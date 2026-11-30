import Link from 'next/link';

export default function CategoryRow({ categories, activeCategory, onSelect }) {
  return (
    <section className="w-full bg-white py-10 sm:py-14 border-b border-[#f7f8f5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
        <div className="mb-6 sm:mb-8">
          <h2 className="text-[28px] sm:text-[34px] font-bold text-[#202d28] tracking-tight">
            Bugun nima yeymiz?
          </h2>
          <p className="text-[14px] sm:text-[15px] text-[#748079] mt-1">
            Kayfiyatingizga mos taomni tanlang
          </p>
        </div>

        {/* Scrollable Categories List */}
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2">
          {categories.filter(c => c.id !== 'all').map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onSelect ? onSelect(cat.id) : null}
                className={`relative flex items-center gap-3 p-2.5 pr-6 rounded-[16px] border transition-all duration-300 ease-out shrink-0 active:scale-95 text-left group ${
                  isSelected
                    ? 'border-[#f35c2b] bg-[#fff5e9] shadow-[0_8px_20px_-4px_rgba(243,92,43,0.22)] -translate-y-0.5'
                    : 'border-[#e9ede9] bg-white hover:border-[#f35c2b]/40 hover:bg-[#f7f8f5] hover:-translate-y-0.5'
                }`}
              >
                {/* Active Indicator Pip */}
                {isSelected && (
                  <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[#f35c2b] ring-2 ring-white animate-badge-pulse" />
                )}
                <div className="w-[64px] h-[64px] rounded-[12px] bg-[#f7f8f5] overflow-hidden shrink-0">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
                  />
                </div>
                <div>
                  <span className={`block font-semibold text-[15px] transition-colors duration-200 ${
                    isSelected ? 'text-[#f35c2b]' : 'text-[#202d28]'
                  }`}>
                    {cat.name}
                  </span>
                  <span className="text-[12px] text-[#748079]">
                    {cat.count} taom
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
