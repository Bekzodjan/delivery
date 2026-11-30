import { Star, Clock } from 'lucide-react';

export default function RestaurantCard({ restaurant }) {
  const formattedFee = new Intl.NumberFormat('uz-UZ').format(restaurant.deliveryFee) + ' so‘m yetkazish';

  return (
    <div className="bg-white border border-[#e9ede9] rounded-[20px] overflow-hidden flex flex-col transition-all duration-[450ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_20px_40px_-10px_rgba(32,45,40,0.09),0_8px_18px_-4px_rgba(32,45,40,0.04)] hover:border-[#f35c2b]/35 group cursor-pointer">
      {/* Restaurant Image */}
      <div className="relative w-full h-[182px] bg-[#f7f8f5] overflow-hidden">
        <img
          src={restaurant.image}
          alt={restaurant.name}
          className="w-full h-full object-cover transition-transform duration-[750ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108"
        />

        {restaurant.badge && (
          <div className="absolute top-3 left-3 bg-[#f35c2b] text-white px-3 py-1 rounded-[10px] shadow-sm transition-transform duration-300 group-hover:scale-105">
            <span className="text-[12px] font-semibold">{restaurant.badge}</span>
          </div>
        )}
      </div>

      {/* Restaurant Details */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="font-bold text-[19px] text-[#202d28] group-hover:text-[#f35c2b] transition-colors duration-200">
              {restaurant.name}
            </h3>
            <div className="flex items-center gap-1 text-[14px] font-bold text-[#202d28]">
              <Star className="w-4 h-4 fill-[#f59e0b] text-[#f59e0b]" />
              <span>{restaurant.rating}</span>
            </div>
          </div>

          <p className="text-[13px] text-[#748079] mb-3">
            {restaurant.cuisine}
          </p>
        </div>

        <div className="flex items-center gap-2 text-[12px] text-[#748079] pt-3 border-t border-[#f7f8f5]">
          <Clock className="w-3.5 h-3.5 text-[#748079]" />
          <span>{restaurant.deliveryTime}</span>
          <span>·</span>
          <span>{formattedFee}</span>
        </div>
      </div>
    </div>
  );
}
