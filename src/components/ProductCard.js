import Image from 'next/image';
import { useCart } from '@/context/CartContext';
import { Star, Heart } from 'lucide-react';
import { useState } from 'react';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const [isSaved, setIsSaved] = useState(false);
  const [addedAnim, setAddedAnim] = useState(false);

  const handleAdd = () => {
    addToCart(product, 1);
    setAddedAnim(true);
    setTimeout(() => setAddedAnim(false), 900);
  };

  const formattedPrice = new Intl.NumberFormat('uz-UZ').format(product.price) + ' so‘m';

  return (
    <div className="bg-white border border-[#e9ede9] rounded-[20px] overflow-hidden flex flex-col transition-all duration-[450ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_20px_40px_-10px_rgba(32,45,40,0.09),0_8px_18px_-4px_rgba(32,45,40,0.04)] hover:border-[#f35c2b]/35 group">
      {/* Image container */}
      <div className="relative w-full h-[176px] bg-[#f7f8f5] overflow-hidden">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-[750ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108"
        />

        {/* Badge */}
        {product.badge && (
          <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm px-3 py-1 rounded-[10px] shadow-sm transition-transform duration-300 group-hover:scale-105">
            <span className="text-[11px] font-bold text-[#f35c2b] uppercase tracking-wider">
              {product.badge}
            </span>
          </div>
        )}

        {/* Save button */}
        <button
          onClick={() => setIsSaved(!isSaved)}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-[#202d28] hover:text-[#f35c2b] transition-all duration-200 active:scale-90 hover:scale-110 shadow-sm"
          aria-label="Save dish"
        >
          <Heart
            className={`w-4 h-4 transition-colors duration-200 ${isSaved ? 'fill-[#f35c2b] text-[#f35c2b]' : 'text-[#748079]'}`}
          />
        </button>
      </div>

      {/* Info content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="font-semibold text-[17px] text-[#202d28] line-clamp-1">
              {product.name}
            </h3>
            <div className="flex items-center gap-1 text-[13px] font-semibold text-[#202d28] shrink-0">
              <Star className="w-3.5 h-3.5 fill-[#f59e0b] text-[#f59e0b]" />
              <span>{product.rating}</span>
            </div>
          </div>

          <p className="text-[13px] text-[#748079] mb-3 line-clamp-1">
            {product.restaurant} · {product.deliveryTime}
          </p>

          {product.description && (
            <p className="text-[12px] text-[#65716a] line-clamp-2 mb-4 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        {/* Price & Add to cart */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#f7f8f5]">
          <span className="font-bold text-[17px] sm:text-[18px] text-[#202d28]">
            {formattedPrice}
          </span>

          <button
            onClick={handleAdd}
            className={`h-[42px] px-4 rounded-[12px] font-semibold text-[13px] transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 shadow-sm ${
              addedAnim
                ? 'bg-[#237451] text-white scale-105 shadow-md shadow-[#237451]/20'
                : 'bg-[#fff5e9] hover:bg-[#ffe7d2] text-[#f35c2b] hover:shadow'
            }`}
          >
            {addedAnim ? 'Qo‘shildi ✓' : '+ Qo‘shish'}
          </button>
        </div>
      </div>
    </div>
  );
}
