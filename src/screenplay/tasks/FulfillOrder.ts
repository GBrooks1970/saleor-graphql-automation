import { Task, type Actor } from '@serenity-js/core';
import { CallGraphQL } from '../abilities/CallGraphQL.js';
import { checkoutNotepadFor, requiredCheckoutNote, OrderDetail, FulfillmentRecord } from '../checkout/CheckoutNotes.js';
import { DomainError, requireOperationPayload } from '../checkout/GraphQLOperation.js';
import { FULFILL_ORDER_MUTATION } from '../checkout/operations.js';

interface FulfillOrderData {
  orderFulfill: {
    order?: {
      id: string;
      number: string;
      status: string;
      paymentStatus: string;
      chargeStatus: string;
      isPaid: boolean;
      fulfillments: Array<{
        id: string;
        status: string;
        lines?: Array<{
          id: string;
          quantity: number;
          orderLine?: {
            id: string;
            productName: string;
          } | null;
        }>;
      }>;
      lines: Array<{
        id: string;
        quantity: number;
        quantityFulfilled: number;
      }>;
    } | null;
    errors: DomainError[];
  };
}

export class FulfillOrder extends Task {
  static allLinesFromAvailableStock(): FulfillOrder {
    return new FulfillOrder();
  }

  constructor() {
    super('#actor allocates stock and fulfils all order lines');
  }

  async performAs(actor: Actor): Promise<void> {
    const orderDetail = requiredCheckoutNote(actor, 'orderDetail');

    if (!orderDetail.lines || orderDetail.lines.length === 0) {
      throw new Error('Cannot fulfil order: no order lines found in order details');
    }

    const unfulfilledLines = orderDetail.lines.filter(
      (line) => line.quantity - line.quantityFulfilled > 0
    );
    if (unfulfilledLines.length === 0) {
      throw new Error('Cannot fulfil order: all order lines are already fulfilled');
    }

    const input = {
      lines: unfulfilledLines.map((line) => {
        const unfulfilledQty = line.quantity - line.quantityFulfilled;
        const stocks = line.variant?.stocks ?? [];
        const hasSufficientStock = (stock: (typeof stocks)[number]) =>
          stock.quantity - stock.quantityAllocated >= unfulfilledQty;

        // Prefer 'Default Warehouse' when it holds sufficient unallocated stock; otherwise pick the first sufficient warehouse.
        const selectedStock =
          stocks.find((s) => s.warehouse.name === 'Default Warehouse' && hasSufficientStock(s)) ??
          stocks.find(hasSufficientStock);

        if (!selectedStock) {
          throw new Error(
            `Cannot fulfil order: no warehouse holds sufficient available stock for order line ${line.id} (required: ${unfulfilledQty})`
          );
        }

        return {
          orderLineId: line.id,
          stocks: [
            {
              warehouse: selectedStock.warehouse.id,
              quantity: unfulfilledQty,
            },
          ],
        };
      }),
      notifyCustomer: false,
      allowStockToBeExceeded: false,
    };

    const response = await CallGraphQL.as(actor).execute<FulfillOrderData>(FULFILL_ORDER_MUTATION, {
      order: orderDetail.id,
      input,
    });

    const payload = requireOperationPayload('FulfillOrder', response, response.data?.orderFulfill);

    if (!payload.order) {
      throw new Error('FulfillOrder returned no order');
    }

    const updatedOrder = payload.order;
    const latestFulfillment: FulfillmentRecord | undefined = updatedOrder.fulfillments.at(-1);
    if (!latestFulfillment) {
      throw new Error('FulfillOrder returned no fulfilment records');
    }

    checkoutNotepadFor(actor).set('fulfillment', latestFulfillment);
    checkoutNotepadFor(actor).set('order', {
      ...requiredCheckoutNote(actor, 'order'),
      status: updatedOrder.status,
      paymentStatus: updatedOrder.paymentStatus,
      chargeStatus: updatedOrder.chargeStatus,
    });

    // Update lines in orderDetail
    const updatedLines = orderDetail.lines.map((existingLine) => {
      const match = updatedOrder.lines.find((l) => l.id === existingLine.id);
      return match ? { ...existingLine, quantityFulfilled: match.quantityFulfilled } : existingLine;
    });

    const updatedDetail: OrderDetail = {
      ...orderDetail,
      status: updatedOrder.status,
      paymentStatus: updatedOrder.paymentStatus,
      chargeStatus: updatedOrder.chargeStatus,
      isPaid: updatedOrder.isPaid,
      fulfillments: updatedOrder.fulfillments,
      lines: updatedLines,
    };

    checkoutNotepadFor(actor).set('orderDetail', updatedDetail);
  }
}
