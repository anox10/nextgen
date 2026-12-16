import React, { useEffect, useRef, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { CartItem } from '../components/Modals';
import { apiRequest } from '../lib/api';

const FOOD_ITEMS = [
  { id: 'f1', emoji: '🍛', title: 'Masala Dosa', subtitle: 'Crispy + chutney', price: 40 },
  { id: 'f2', emoji: '🍜', title: 'Maggi', subtitle: 'Masala / Cheese', price: 30 },
  { id: 'f3', emoji: '🍕', title: 'Veg Pizza', subtitle: 'Cheesy 8 inch', price: 99 },
  { id: 'f4', emoji: '🍔', title: 'Veg Burger', subtitle: 'Patty + Fries', price: 49 },
  { id: 'f5', emoji: '🥤', title: 'Cold Coffee', subtitle: 'Chilled', price: 50 },
  { id: 'f6', emoji: '🍰', title: 'Brownie', subtitle: 'Chocolate warm', price: 45 },
];

interface FlyingItem {
  id: number;
  emoji: string;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
}

export default function FoodMenu({ onAddToCart, cartCount, onOpenCart }: { onAddToCart: (item: CartItem) => void; cartCount: number; onOpenCart: () => void }) {
  const [foodItems, setFoodItems] = useState(FOOD_ITEMS);
  const cartButtonRef = useRef<HTMLButtonElement>(null);
  const nextFlightId = useRef(0);
  const [flyingItems, setFlyingItems] = useState<FlyingItem[]>([]);

  useEffect(() => {
    apiRequest<{ items: Array<{ id: string; name: string; subtitle: string; emoji: string; price: number | string; available: boolean }> }>('/api/service-owners/menu')
      .then(({ items }) => setFoodItems(items.filter((item) => item.available).map((item) => ({ id: item.id, title: item.name, subtitle: item.subtitle, emoji: item.emoji, price: Number(item.price) }))))
      .catch(() => undefined);
  }, []);

  const addItem = (item: typeof FOOD_ITEMS[number], source: HTMLButtonElement) => {
    onAddToCart({ id: item.id, name: item.title, price: item.price, qty: 1, emoji: item.emoji });

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !cartButtonRef.current) return;
    const sourceRect = source.getBoundingClientRect();
    const cartRect = cartButtonRef.current.getBoundingClientRect();
    const x = sourceRect.left + sourceRect.width / 2;
    const y = sourceRect.top + sourceRect.height / 2;
    const targetX = cartRect.left + cartRect.width / 2;
    const targetY = cartRect.top + cartRect.height / 2;
    const id = nextFlightId.current++;

    setFlyingItems((previous) => [...previous, {
      id,
      emoji: item.emoji,
      x,
      y,
      deltaX: targetX - x,
      deltaY: targetY - y,
    }]);
  };

  return (
    <div className="min-h-screen bg-cream">
      {flyingItems.map((flight) => (
        <span
          key={flight.id}
          aria-hidden="true"
          className="food-cart-flight"
          style={{
            left: flight.x,
            top: flight.y,
            '--flight-x': `${flight.deltaX}px`,
            '--flight-y': `${flight.deltaY}px`,
          } as React.CSSProperties}
          onAnimationEnd={() => setFlyingItems((previous) => previous.filter((item) => item.id !== flight.id))}
        >
          {flight.emoji}
        </span>
      ))}
      <main className="mx-auto ml-0 w-full max-w-[1200px] px-4 pb-8 pt-20 sm:px-6 lg:ml-72 lg:px-10 lg:pt-12">
        <div className="mb-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl lg:text-5xl">Food Menu</h1>
            <p className="text-soft mt-2">Fresh campus canteen items, delivered in 15 mins.</p>
          </div>
          <button
            ref={cartButtonRef}
            onClick={onOpenCart}
            className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-terracotta text-white font-bold text-sm cursor-pointer hover:bg-terracotta/90 shadow-md transition-colors relative"
          >
            <ShoppingCart className="w-5 h-5" />
            <span>My Cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-sage text-white text-xs flex items-center justify-center font-bold border-2 border-cream">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {foodItems.map((item) => (
            <div key={item.id} className="stat-card p-6 rounded-[2rem] flex flex-col items-center justify-between min-h-[220px]">
              <div className="w-14 h-14 rounded-2xl bg-stone/20 flex items-center justify-center text-3xl mb-3">
                {item.emoji}
              </div>
              <div className="text-center flex-1">
                <h3 className="font-serif text-xl font-bold text-ink mb-1">{item.title}</h3>
                <p className="text-xs text-soft mb-3">{item.subtitle}</p>
                <div className="font-serif text-lg font-bold text-sage">₹{item.price}</div>
              </div>
              <button
                onClick={(event) => addItem(item, event.currentTarget)}
                className="w-full mt-4 py-2.5 rounded-xl bg-terracotta/10 text-terracotta font-bold text-xs hover:bg-terracotta hover:text-white transition-all flex items-center justify-center gap-1.5 shadow-sm"
              >
                <span>+</span>
                <span>Add to Cart</span>
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
