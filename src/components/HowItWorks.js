export default function HowItWorks() {
  const steps = [
    {
      num: '01',
      title: 'Manzilingizni kiriting',
      desc: 'Sizga yaqin va tez yetkazadigan restoranlarni bir zumda topamiz.',
    },
    {
      num: '02',
      title: 'Sevimli taomingizni tanlang',
      desc: 'Turli xil boy menyudan yoqqan mazali taomlarni savatga qo‘shing.',
    },
    {
      num: '03',
      title: 'Buyurtmangizni kutib oling',
      desc: 'Kuryerimiz taomni qaynoqligicha va xavfsiz holda eshigingizga yetkazadi.',
    },
  ];

  return (
    <section className="w-full bg-[#fbfcfb] py-14 sm:py-20 border-t border-b border-[#e9ede9]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
        <h2 className="text-[28px] sm:text-[34px] font-bold text-[#202d28] mb-10 tracking-tight">
          Mazali taomgacha atigi 3 qadam
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((st, idx) => (
            <div
              key={st.num}
              className="bg-white p-6 sm:p-8 rounded-[20px] border border-[#e9ede9] flex items-start gap-5 hover:border-[#f35c2b]/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_-8px_rgba(32,45,40,0.08)] group"
            >
              <div className="w-12 h-12 rounded-[14px] bg-[#fff5e9] text-[#f35c2b] font-bold text-[18px] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#ffe7d2]">
                {st.num}
              </div>
              <div className="space-y-1.5">
                <h3 className="font-bold text-[18px] text-[#202d28] transition-colors duration-200 group-hover:text-[#f35c2b]">
                  {st.title}
                </h3>
                <p className="text-[14px] text-[#748079] leading-relaxed">
                  {st.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
