import {Navigation, Package, RotateCcw} from 'lucide-react';
import {OrderRecord} from '../types/delivery';
import {FoodImage} from './FoodImage';

interface OrdersHistoryViewProps {
  orders: OrderRecord[];
  onTrackOrder: (orderId: string) => void;
  onReorder: (order: OrderRecord) => void;
  onBrowseRestaurants: () => void;
  onSendPackage: () => void;
}

export function OrdersHistoryView({
  orders,
  onTrackOrder,
  onReorder,
  onBrowseRestaurants,
  onSendPackage,
}: OrdersHistoryViewProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-900">
            Your Orders & Packages
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Track active deliveries, send parcels, or reorder your favorites
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSendPackage}
            className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Send Package
          </button>
          <button
            type="button"
            onClick={onBrowseRestaurants}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            New Food Order
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-display font-semibold text-zinc-900">
            No orders yet
          </p>
          <p className="text-sm text-zinc-500">
            Your food orders, package deliveries, and courier receipts will
            appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isActive = order.status !== 'delivered';
            const isPackage = order.orderType === 'package';
            const summaryLine = isPackage
              ? order.packageDetails
                ? `${order.packageDetails.packageSizeLabel} · ${order.packageDetails.category} · To ${order.packageDetails.dropoffContactName}`
                : 'Point-to-point parcel delivery'
              : order.items
                  .map((i) => `${i.quantity}x ${i.item.name}`)
                  .join(', ');

            return (
              <article
                key={order.id}
                className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {isPackage ? (
                    <div className="w-20 h-16 rounded-xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center shrink-0">
                      <Package className="w-6 h-6" aria-hidden="true" />
                    </div>
                  ) : (
                    <div className="w-20 h-16 rounded-xl overflow-hidden bg-zinc-100 shrink-0">
                      <FoodImage
                        src={
                          order.imageUrl ||
                          order.restaurant?.imageUrl ||
                          '/src/assets/images/hero_american_feast_1796400290265.jpg'
                        }
                        alt={order.pickupTitle}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-display font-bold text-zinc-900 truncate">
                        {order.pickupTitle}
                      </h2>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isActive ? 'text-red-600' : 'text-zinc-500'
                        }`}
                      >
                        · {isActive ? 'In Progress' : 'Delivered'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 truncate">
                      Order #{order.id} · {order.placedAt} · Courier:{' '}
                      {order.courier.name}
                    </p>
                    <p className="text-xs text-zinc-600 truncate">
                      {summaryLine}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-bold text-zinc-900 tabular-nums">
                      ${order.total.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      Tip: ${order.tipAmount.toFixed(2)}
                    </p>
                  </div>

                  {isActive ? (
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Track Live</span>
                    </button>
                  ) : isPackage ? (
                    <button
                      type="button"
                      onClick={onSendPackage}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors"
                    >
                      <Package className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Send Again</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReorder(order)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reorder</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
