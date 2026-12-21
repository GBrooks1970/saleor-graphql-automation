import { CHECKOUT_OPERATIONS } from '../checkout/operations.js';

export const GET_SHOP_INFO_QUERY = `
  query GetShopInfo {
    shop {
      name
      description
      defaultCountry {
        code
      }
    }
  }
`;

export const GET_PRODUCTS_QUERY = `
  query GetProducts($first: Int, $channel: String!, $after: String) {
    products(first: $first, channel: $channel, after: $after) {
      totalCount
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      edges {
        cursor
        node {
          id
          name
          slug
          pricing {
            priceRange {
              start {
                gross {
                  amount
                  currency
                }
              }
            }
          }
          category {
            name
          }
        }
      }
    }
  }
`;

export const TOKEN_CREATE_MUTATION = `
  mutation TokenCreate($email: String!, $password: String!) {
    tokenCreate(email: $email, password: $password) {
      token
      refreshToken
      csrfToken
      user {
        id
        email
        isStaff
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

export const TOKEN_REFRESH_MUTATION = `
  mutation TokenRefresh($refreshToken: String!) {
    tokenRefresh(refreshToken: $refreshToken) {
      token
      errors {
        field
        message
        code
      }
    }
  }
`;

export const GET_CURRENT_USER_QUERY = `
  query GetCurrentUser {
    me {
      id
      email
      isStaff
    }
  }
`;

export const PHASE_1_OPERATIONS = [
  ['GetShopInfo', GET_SHOP_INFO_QUERY],
  ['GetProducts', GET_PRODUCTS_QUERY],
  ['TokenCreate', TOKEN_CREATE_MUTATION],
  ['TokenRefresh', TOKEN_REFRESH_MUTATION],
  ['GetCurrentUser', GET_CURRENT_USER_QUERY],
] as const;

export * from '../checkout/operations.js';

export const ALL_GRAPHQL_OPERATIONS = [
  ...PHASE_1_OPERATIONS,
  ...CHECKOUT_OPERATIONS,
] as const;
