import { Ability } from '@serenity-js/core';
import { parse, type DocumentNode } from 'graphql';
import {
  assertResponseLatency,
  GraphQLOperationError,
  type GraphQLErrorCategory,
} from '../errors/GraphQLOperationError.js';
import { parsePositiveIntEnv } from '../../support/env.js';

export interface GraphQLErrorLocation {
  line: number;
  column: number;
}

export interface GraphQLErrorExtension {
  code?: string;
  exception?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface GraphQLError {
  message: string;
  locations?: GraphQLErrorLocation[];
  path?: Array<string | number>;
  extensions?: GraphQLErrorExtension;
}

export interface GraphQLResponse<T = Record<string, unknown>> {
  data?: T | null;
  errors?: GraphQLError[];
  status: number;
  latencyMs: number;
  headers: Record<string, string>;
  errorCategory?: GraphQLErrorCategory;
  timeoutMs?: number;
  maxLatencyMs?: number;
}

export class CallGraphQL extends Ability {
  private lastResponse?: GraphQLResponse<unknown>;
  private authToken?: string;

  static using(
    endpoint: string = process.env.SALEOR_GRAPHQL_URL || 'http://localhost:8000/graphql/',
    defaultHeaders: Record<string, string> = {},
    options?: { timeoutMs?: number; maxLatencyMs?: number; readOnly?: boolean }
  ): CallGraphQL {
    return new CallGraphQL(
      endpoint,
      defaultHeaders,
      options?.timeoutMs,
      options?.maxLatencyMs,
      options?.readOnly
    );
  }

  constructor(
    private readonly endpoint: string,
    private readonly defaultHeaders: Record<string, string> = {},
    private defaultTimeoutMs: number = parsePositiveIntEnv('SALEOR_GRAPHQL_TIMEOUT_MS', 15000),
    private defaultMaxLatencyMs: number = parsePositiveIntEnv('SALEOR_GRAPHQL_MAX_LATENCY_MS', 2000),
    private readonly readOnly: boolean = false
  ) {
    super();
  }

  public isReadOnly(): boolean {
    return this.readOnly;
  }

  public setAuthToken(token: string): void {
    this.authToken = token;
  }

  public clearAuthToken(): void {
    this.authToken = undefined;
  }

  public getAuthToken(): string | undefined {
    return this.authToken;
  }

  public getLastResponse<T = unknown>(): GraphQLResponse<T> | undefined {
    return this.lastResponse as GraphQLResponse<T> | undefined;
  }

  public getLastError(): GraphQLError | undefined {
    return this.lastResponse?.errors?.[0];
  }

  public getLastErrors(): GraphQLError[] {
    return this.lastResponse?.errors || [];
  }

  public getLastLatencyMs(): number {
    return this.lastResponse?.latencyMs || 0;
  }

  public getEffectiveTimeoutMs(): number {
    return this.defaultTimeoutMs;
  }

  public setDefaultTimeoutMs(ms: number): void {
    this.defaultTimeoutMs = ms;
  }

  public getEffectiveMaxLatencyMs(): number {
    return this.defaultMaxLatencyMs;
  }

  public setDefaultMaxLatencyMs(ms: number): void {
    this.defaultMaxLatencyMs = ms;
  }

  public assertLatencyWithin(maxLatencyMs?: number, operation?: string): void {
    const threshold = maxLatencyMs ?? this.defaultMaxLatencyMs;
    const latency = this.getLastLatencyMs();
    assertResponseLatency(operation || 'GraphQL operation', latency, threshold);
  }

  public async execute<T = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
    headers: Record<string, string> = {},
    timeoutMs?: number
  ): Promise<GraphQLResponse<T>> {
    if (this.readOnly) {
      let document: DocumentNode;
      try {
        document = parse(query);
      } catch (err: unknown) {
        throw new GraphQLOperationError(
          'DOMAIN_ERROR',
          'ReadOnlySmokeGuard',
          'Blocked unparseable GraphQL document in read-only smoke mode',
          { cause: err }
        );
      }
      for (const definition of document.definitions) {
        if (definition.kind === 'OperationDefinition' && definition.operation === 'mutation') {
          const opName = definition.name?.value ?? 'AnonymousMutation';
          throw new GraphQLOperationError(
            'DOMAIN_ERROR',
            opName,
            `Blocked GraphQL mutation "${opName}" in read-only smoke mode`
          );
        }
      }
    }

    const effectiveTimeoutMs = timeoutMs ?? this.defaultTimeoutMs;
    const combinedHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...this.defaultHeaders,
      ...headers,
    };

    const hasAuthorizationHeader = Object.keys(combinedHeaders).some(
      (key) => key.toLowerCase() === 'authorization'
    );
    if (this.authToken && !hasAuthorizationHeader) {
      combinedHeaders['Authorization'] = `Bearer ${this.authToken}`;
    }

    const startTime = performance.now();
    let signal: AbortSignal | undefined;
    try {
      signal = AbortSignal.timeout(effectiveTimeoutMs);
    } catch {
      // Fallback if AbortSignal.timeout is not supported
    }

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: combinedHeaders,
        body: JSON.stringify({ query, variables }),
        signal,
      });

      const latencyMs = Math.round(performance.now() - startTime);
      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      let json: { data?: T; errors?: GraphQLError[] };
      let invalidJson = false;
      try {
        const parsed: unknown = await response.json();
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          invalidJson = true;
          json = {
            errors: [
              {
                message: `Invalid JSON response: expected JSON object payload (HTTP ${response.status})`,
              },
            ],
          };
        } else {
          json = parsed as { data?: T; errors?: GraphQLError[] };
        }
      } catch {
        invalidJson = true;
        json = { errors: [{ message: `Invalid JSON response: ${response.statusText || response.status}` }] };
      }

      let errorCategory: GraphQLErrorCategory | undefined;
      if (invalidJson) {
        errorCategory = 'INVALID_JSON';
      } else if (response.status < 200 || response.status >= 300) {
        errorCategory = 'HTTP_ERROR';
      } else if (json.errors?.length) {
        errorCategory = 'GRAPHQL_ERROR';
      }

      const result: GraphQLResponse<T> = {
        data: json.data,
        errors: json.errors,
        status: response.status,
        latencyMs,
        headers: responseHeaders,
        errorCategory,
        timeoutMs: effectiveTimeoutMs,
        maxLatencyMs: this.defaultMaxLatencyMs,
      };

      this.lastResponse = result;
      return result;
    } catch (err: unknown) {
      const latencyMs = Math.round(performance.now() - startTime);
      const errObj = err instanceof Error ? err : undefined;
      const errCause = errObj && 'cause' in errObj ? (errObj as Error & { cause?: unknown }).cause : undefined;
      const causeName = errCause instanceof Error ? errCause.name : undefined;
      const isTimeout =
        errObj?.name === 'TimeoutError' ||
        (errObj?.name === 'AbortError' && signal?.aborted) ||
        causeName === 'TimeoutError';

      const errorCategory: GraphQLErrorCategory = isTimeout ? 'TIMEOUT' : 'NETWORK';
      const message = isTimeout
        ? `GraphQL request timed out after ${effectiveTimeoutMs}ms`
        : (errObj?.message || 'Network error executing GraphQL query');

      const result: GraphQLResponse<T> = {
        data: null,
        errors: [{ message }],
        status: 0,
        latencyMs,
        headers: {},
        errorCategory,
        timeoutMs: effectiveTimeoutMs,
        maxLatencyMs: this.defaultMaxLatencyMs,
      };

      this.lastResponse = result;
      return result;
    }
  }
}
