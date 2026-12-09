import React from 'react';
import { Phone, MessageCircle, Navigation, Calendar, ShoppingBag } from 'lucide-react';
import { BUSINESS_INFO, getWhatsAppUrl } from '../data/businessInfo.ts';
import { useCart } from '../context/CartContext.tsx';

interface BottomActionBarProps {
  onOpenBookVisit: () => void;
}

export const BottomActionBar: React.FC<BottomActionBarProps> = ({ onOpenBookVisit }) => {
  const { totalItems, setIsCartOpen } = useCart();
  const generalWhatsApp = getWhatsAppUrl('Hello Kundan Gold, I would like to enquire about your jewellery collections.');

  return (
    <aside
      aria-label="Quick contact toolbar"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF] border-t border-[#E5DDD0] pt-1.5 px-2"
      style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="max-w-md mx-auto grid grid-cols-5 gap-1 text-center text-[10px] font-semibold text-[#1C1917]">
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="relative flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm cursor-pointer"
        >
          <div className="relative">
            <ShoppingBag className="w-4 h-4 mb-0.5 text-[#7D1922]" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#7D1922] text-[#FAF8F4] text-[9px] w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                {totalItems}
              </span>
            )}
          </div>
          <span>Bag</span>
        </button>

        <a
          href={generalWhatsApp}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm"
        >
          <MessageCircle className="w-4 h-4 mb-0.5 text-[#166534]" />
          <span>WhatsApp</span>
        </a>

        <a
          href={`tel:${BUSINESS_INFO.phone}`}
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm"
        >
          <Phone className="w-4 h-4 mb-0.5 text-[#865F14]" />
          <span>Call</span>
        </a>

        <a
          href={BUSINESS_INFO.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm"
        >
          <Navigation className="w-4 h-4 mb-0.5 text-[#865F14]" />
          <span>Map</span>
        </a>

        <button
          type="button"
          onClick={onOpenBookVisit}
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm cursor-pointer"
        >
          <Calendar className="w-4 h-4 mb-0.5 text-[#7D1922]" />
          <span>Visit</span>
        </button>
      </div>
    </aside>
  );
};
