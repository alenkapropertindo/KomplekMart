import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Plus, 
  Check, 
  ChevronRight, 
  X,
  Flame,
  Truck,
  Zap,
  Wheat,
  Droplet,
  Egg,
  Soup,
  GlassWater,
  Tag,
  Utensils,
  Sparkles,
  Home,
  Package
} from 'lucide-react';
import { Product, CartItem } from '../types';

interface CustomerHomeProps {
  products: Product[];
  cartCount: number;
  cart?: CartItem[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSwitchScreen: (screen: 'home' | 'cart' | 'account' | 'admin') => void;
}

export default function CustomerHome({
  products,
  cart = [],
  onSelectProduct,
  onAddToCart,
}: CustomerHomeProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [addedAnimationId, setAddedAnimationId] = useState<string | null>(null);
  const [showAllPromo, setShowAllPromo] = useState(false);

  // Auto Scroll Carousel for Harga Promo
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el || isCarouselHovered) return;

    const interval = setInterval(() => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (el.scrollLeft >= maxScroll - 10) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: 195, behavior: 'smooth' });
      }
    }, 3800);

    return () => clearInterval(interval);
  }, [isCarouselHovered, products]);

  // Filters
  const categories = [
    { name: 'Beras', icon: Wheat },
    { name: 'Tepung', icon: Wheat },
    { name: 'Minyak', icon: Droplet },
    { name: 'Telur', icon: Egg },
    { name: 'Mie Instan', icon: Soup },
    { name: 'Air Minum', icon: GlassWater },
    { name: 'Bumbu Dapur', icon: Utensils },
    { name: 'Sabun', icon: Sparkles },
    { name: 'Rumah Tangga', icon: Home },
    { name: 'Lain-lain', icon: Package },
  ];

  const promoProducts = products.filter(p => p.isFlashSale);
  const fastDeliveryProducts = products.filter(p => p.isFastDelivery);

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory
      ? selectedCategory === 'Air Minum'
        ? p.category === 'Air Minum' || p.category === 'Air Mineral'
        : p.category === selectedCategory
      : true;
    return matchesSearch && matchesCategory;
  });

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    onAddToCart(product);
    setAddedAnimationId(product.id);
    setTimeout(() => {
      setAddedAnimationId(null);
    }, 1200);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-2xl mx-auto pb-28 relative"
    >

      {/* Search Bar */}
      <section className="mb-4">
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-14 pl-12 pr-4 bg-white border border-slate-100 shadow-sm rounded-2xl text-slate-700 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#ff2d88]/20 transition-all focus:border-[#ff2d88]" 
            placeholder="Cari kebutuhan harian di kompleks..."
          />
        </div>
      </section>

      {/* ========================================================================= */}
      

      {/* Antar Cepat Section (Placed below Flash Sale) */}
      {fastDeliveryProducts.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-3 bg-[#ff2d88]/5 px-4 py-3 rounded-2xl border border-[#ff2d88]/10">
            <div className="flex items-center gap-2">
              <div className="bg-[#ff2d88] text-white p-1.5 rounded-xl flex items-center justify-center shadow-md animate-pulse">
                <Zap className="w-4 h-4 fill-white text-white" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-800 tracking-tight leading-none">Antar Cepat Kompleks</h3>
                <span className="text-[10px] font-bold text-slate-500">Estimasi 10-15 Menit Sampai!</span>
              </div>
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider text-[#ff2d88] bg-orange-100/50 px-2.5 py-1 rounded-full border border-pink-200/50">
              ⚡ KIRIM INSTAN
            </span>
          </div>

          {/* 2-Column Grid */}
          <div className="grid grid-cols-2 gap-4">
            {fastDeliveryProducts.map((p) => {
              const isInCart = cart.some(item => item.product.id === p.id);
              const isAdded = addedAnimationId === p.id || isInCart;
              return (
                <div 
                  key={p.id}
                  onClick={() => onSelectProduct(p)}
                  className="bg-white rounded-2xl p-3 shadow-md border border-slate-100 hover:border-[#ff2d88]/20 relative flex flex-col gap-2.5 group hover:shadow-lg transition-all duration-200 cursor-pointer overflow-hidden"
                >
                  {/* Badge Express */}
                  <div className="absolute top-3 left-3 z-10 bg-[#006e2f] text-white text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm flex items-center gap-1">
                    <Truck className="w-2.5 h-2.5" />
                    <span>ONGKIR RP0</span>
                  </div>

                  {/* Cover Image */}
                  <div className="h-32 w-full rounded-xl overflow-hidden bg-slate-50 relative flex items-center justify-center">
                    <img 
                      alt={p.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                      src={p.image}
                    />
                    {p.left && p.left <= 15 && (
                      <div className="absolute bottom-1 right-1 bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-md">
                        Sisa {p.left}
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex flex-col flex-grow text-left">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-bold text-[#ff2d88] uppercase tracking-wider leading-none truncate">
                        {p.category}
                      </span>
                      {p.unit && (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md flex-shrink-0 leading-none">
                          {p.unit}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-black text-slate-800 leading-snug tracking-tight mt-1 truncate" title={p.name}>
                      {p.name}
                    </span>

                    {/* Pricing and Cart button */}
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-col">
                        <span className="text-[12px] font-black text-[#ff2d88]">
                          Rp {p.price.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <button 
                        onClick={(e) => handleQuickAdd(e, p)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer ${
                          isAdded || isInCart ? 'bg-[#006e2f] text-white' : 'bg-[#ff2d88] text-white hover:opacity-95'
                        }`}
                      >
                        {isAdded || isInCart ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <Plus className="w-4 h-4 stroke-[3]" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}


      {/* HARGA PROMO SECTION */}
      {/* ========================================================================= */}
      <section className="mb-6">
        <div className="bg-[#fce4ec] border border-[#f8bbd0] rounded-3xl p-4 sm:p-5 shadow-xs relative overflow-hidden">
          
          {/* Header Bar */}
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#f48fb1]/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#ff2d88] text-white flex items-center justify-center shadow-xs">
                <Tag className="w-4 h-4 stroke-[2.5]" />
              </div>
              <h3 className="font-black italic text-slate-900 text-base sm:text-lg tracking-tight">
                Pomo Hari Ini..
              </h3>
            </div>

            <span className="text-[10px] sm:text-xs font-extrabold text-[#ff2d88] bg-white/90 border border-[#f48fb1] px-3 py-1 rounded-full shadow-xs">
              🔥 Hemat Setiap Hari
            </span>
          </div>

          {/* Body: Single Horizontal Track */}
          <div 
            className="mt-3.5 relative"
            onMouseEnter={() => setIsCarouselHovered(true)}
            onMouseLeave={() => setIsCarouselHovered(false)}
          >
            <div 
              ref={carouselRef}
              className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x scroll-smooth -mx-1 px-1 items-stretch"
            >
              
              {/* BOX 1: Highlight Promo Card */}
              

              {/* DEAL CARDS */}
              {promoProducts.map((p) => {
                const isAdded = addedAnimationId === p.id;
                const discountPercentage = p.originalPrice && p.originalPrice > p.price
                  ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                  : 0;

                return (
                  <div 
                    key={p.id}
                    onClick={() => onSelectProduct(p)}
                    className="min-w-[165px] sm:min-w-[185px] w-[165px] sm:w-[185px] bg-white rounded-2xl p-3 shadow-xs border border-[#f48fb1]/80 hover:border-[#ff2d88]/40 relative flex flex-col justify-between group hover:shadow-md transition-all duration-200 cursor-pointer snap-start flex-shrink-0"
                  >
                    <div>
                      {/* Product Thumbnail */}
                      <div className="h-28 w-full rounded-xl overflow-hidden bg-slate-50 relative border border-slate-100">
                        {discountPercentage > 0 && (
                          <span className="absolute top-2 left-2 z-10 bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded shadow-xs">
                            -{discountPercentage}%
                          </span>
                        )}

                        <img 
                          alt={p.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                          src={p.image}
                        />
                      </div>

                      {/* Header details */}
                      <div className="mt-2 text-left">
                        <div className="flex items-center gap-1.5 min-w-0 mb-0.5">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide truncate">
                            {p.category}
                          </span>
                          {p.unit && (
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md flex-shrink-0 leading-none">
                              {p.unit}
                            </span>
                          )}
                        </div>
                        <h5 className="text-xs font-black text-slate-800 leading-snug truncate" title={p.name}>
                          {p.name}
                        </h5>

                        {/* Large Orange Price & Strikethrough */}
                        <div className="mt-1.5">
                          <span className="text-base sm:text-lg font-black text-[#ff2d88] block leading-none">
                            Rp {p.price.toLocaleString('id-ID')}
                          </span>
                          {p.originalPrice && p.originalPrice > p.price && (
                            <span className="text-[11px] font-semibold text-slate-400 line-through leading-none block mt-1">
                              Rp {p.originalPrice.toLocaleString('id-ID')}
                            </span>
                          )}
                        </div>

                        {/* Stock info */}
                        <div className="mt-2">
                          <span className="text-xs font-bold text-[#ff2d88] block leading-none">
                            Stok {p.left ?? 20}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Button: Always "+ Keranjang" */}
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <button 
                        onClick={(e) => handleQuickAdd(e, p)}
                        className={`w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer ${
                          isAdded 
                            ? 'bg-[#006e2f] text-white' 
                            : 'bg-[#ff2d88] hover:bg-[#e05e00] text-white'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Ditambahkan</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            <span>+ Keranjang</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* End Card: "Lihat Semua" */}
              <div 
                onClick={() => setShowAllPromo(true)}
                className="min-w-[140px] w-[140px] bg-white rounded-2xl p-4 border border-dashed border-[#f48fb1] flex flex-col items-center justify-center text-center gap-2 hover:border-[#ff2d88] transition-all cursor-pointer snap-start flex-shrink-0"
              >
                <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-[#ff2d88]">
                  <Flame className="w-5 h-5 fill-[#ff2d88]" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800">Lihat Semua</span>
                  <span className="text-[9px] font-bold text-slate-400">Harga Promo</span>
                </div>
              </div>
            </div>

            {/* Bottom Right See More Link */}
            <div className="flex justify-end mt-2">
              <button 
                onClick={() => setShowAllPromo(true)}
                className="text-[11px] font-black text-[#ff2d88] hover:text-[#e05e00] flex items-center gap-1 hover:underline cursor-pointer"
              >
                Lihat Lebih Banyak <ChevronRight className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* Categories Grid */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">Kategori</h3>
          <span 
            className="text-xs font-bold text-[#ff2d88] cursor-pointer hover:underline"
            onClick={() => setSelectedCategory(null)}
          >
            Atur Ulang Filter
          </span>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x pointer-events-auto">
          {categories.map((cat, idx) => {
            const IconComponent = cat.icon;
            const isSelected = selectedCategory === cat.name;
            return (
              <div 
                key={idx} 
                onClick={() => setSelectedCategory(isSelected ? null : cat.name)}
                className="flex flex-col items-center gap-2 min-w-[72px] cursor-pointer snap-align-none"
              >
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all shadow-sm ${
                  isSelected 
                    ? 'bg-[#ff2d88] text-white scale-105' 
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}>
                  <IconComponent className="w-6 h-6" />
                </div>
                <span className={`text-[11px] font-bold tracking-tight text-center ${
                  isSelected ? 'text-[#ff2d88]' : 'text-slate-500'
                }`}>
                  {cat.name}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Products list header */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">Katalog Produk</h3>
          <span className="text-xs font-bold text-[#ff2d88] cursor-pointer hover:underline">Lihat Semua</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl text-slate-400 font-medium border border-dashed border-slate-200">
            Tidak ada produk yang cocok dengan pencarian Anda.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {filteredProducts.map((p) => {
              const isInCart = cart.some(item => item.product.id === p.id);
              const isAdded = addedAnimationId === p.id || isInCart;

              return (
                <div 
                  key={p.id}
                  onClick={() => onSelectProduct(p)}
                  className="bg-white rounded-2xl p-3 shadow-sm border border-slate-100 flex flex-col gap-2 relative group transition-all hover:shadow-md cursor-pointer"
                >
                  <div className="h-32 w-full rounded-xl overflow-hidden bg-slate-50 relative">
                    <img 
                      alt={p.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                      src={p.image}
                    />
                  </div>

                  <div className="flex flex-col flex-grow">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide truncate">
                        {p.category}
                      </span>
                      {p.unit && (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md flex-shrink-0 leading-none">
                          {p.unit}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-bold text-slate-800 leading-snug truncate mt-0.5" title={p.name}>
                      {p.name}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-base font-extrabold text-[#006e2f]">
                        Rp {p.price.toLocaleString('id-ID')}
                      </span>
                      {p.isFlashSale && p.originalPrice && p.originalPrice > p.price && (
                        <span className="text-[11px] font-semibold text-slate-400 line-through">
                          Rp {p.originalPrice.toLocaleString('id-ID')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stock Alert Label */}
                  {p.left !== undefined && p.left <= 2 && (
                    <div className="absolute top-4 left-4 bg-red-100 text-red-700 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md">
                      Sisa {p.left}
                    </div>
                  )}

                  {/* Add Button */}
                  <button 
                    onClick={(e) => handleQuickAdd(e, p)}
                    className={`absolute bottom-3 right-3 w-10 h-10 rounded-full flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer ${
                      isAdded || isInCart ? 'bg-[#006e2f] text-white' : 'bg-[#ff2d88] text-white hover:opacity-95'
                    }`}
                  >
                    {isAdded || isInCart ? (
                      <Check className="w-5 h-5 stroke-[3]" />
                    ) : (
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Harga Promo Full modal overlay */}
      {showAllPromo && (
        <div id="modal_harga_promo_all" className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="bg-white w-full max-w-lg rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[80vh]"
          >
            {/* Header Modal */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-orange-500 to-[#ff2d88] text-white relative">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-white" />
                <div>
                  <h4 className="text-base font-black tracking-tight">Katalog Harga Promo</h4>
                  <p className="text-[11px] font-medium text-pink-100">
                    Berlaku setiap hari tanpa batas waktu
                  </p>
                </div>
              </div>
              <button 
                id="btn_close_promo_modal"
                onClick={() => setShowAllPromo(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all border border-white/10 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            {/* List Modal Content */}
            <div className="p-5 overflow-y-auto space-y-4 flex-grow">
              {promoProducts.map((p) => {
                const isAdded = addedAnimationId === p.id;
                const isInCart = cart.some(item => item.product.id === p.id);
                const discountPercentage = p.originalPrice && p.originalPrice > p.price
                  ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                  : 0;

                return (
                  <div 
                    key={p.id}
                    onClick={() => {
                      onSelectProduct(p);
                      setShowAllPromo(false);
                    }}
                    className="flex gap-4 p-3 rounded-2xl bg-slate-50 border border-slate-100 hover:border-[#ff2d88]/25 hover:bg-white transition-all duration-200 cursor-pointer group"
                  >
                    {/* Gambar */}
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-white border border-slate-100 relative flex-shrink-0">
                      {discountPercentage > 0 && (
                        <span className="absolute top-1 left-1 z-10 bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm">
                          -{discountPercentage}%
                        </span>
                      )}
                      <img 
                        alt={p.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                        src={p.image}
                      />
                    </div>

                    {/* Metadata & Details */}
                    <div className="flex-grow flex flex-col justify-between text-left min-w-0">
                      <div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none truncate">
                            {p.category}
                          </span>
                          {p.unit && (
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md flex-shrink-0 leading-none">
                              {p.unit}
                            </span>
                          )}
                        </div>
                        <h5 className="text-sm font-black text-slate-800 leading-snug truncate mt-0.5" title={p.name}>
                          {p.name}
                        </h5>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-sm font-black text-[#ff2d88]">
                            Rp {p.price.toLocaleString('id-ID')}
                          </span>
                          {p.originalPrice && p.originalPrice > p.price && (
                            <span className="text-[11px] font-bold text-slate-400 line-through">
                              Rp {p.originalPrice.toLocaleString('id-ID')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stock */}
                      <div className="mt-1">
                        <span className="text-[11px] font-extrabold text-[#ff2d88]">
                          Stok {p.left ?? 20}
                        </span>
                      </div>
                    </div>

                    {/* Buttons */}
                    <div className="flex items-center self-center flex-shrink-0 pl-1">
                      <button 
                        onClick={(e) => handleQuickAdd(e, p)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer ${
                          isAdded || isInCart 
                            ? 'bg-[#006e2f] text-white' 
                            : 'bg-[#ff2d88] hover:bg-[#e05e00] text-white'
                        }`}
                      >
                        {isAdded || isInCart ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <Plus className="w-4 h-4 stroke-[3]" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Modal Info */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 text-center text-[11px] font-bold text-slate-500">
              🔥 Harga promo berlaku setiap saat tanpa batasan waktu!
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
