import { useState, useEffect, type FormEvent } from 'react';
import { api } from '../lib/api';
import { formatCurrency, cn } from '../lib/utils';
import { 
  Plus, Minus, Send, Clock, Search, Banknote, CreditCard, Sparkles, 
  ShoppingBag, X, ChevronUp, Users, Calculator, CheckSquare, Trash2, Volume2, Check
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';

type OrderItemDraft = {
  draftId: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  customizations: string[];
  note?: string;
};

export default function WaiterDashboard() {
  const context = useOutletContext<{ isDark?: boolean }>();
  const isDark = context?.isDark ?? false;

  const [activeTab, setActiveTab] = useState<'new' | 'active'>('new');
  const [selectedCategory, setSelectedCategory] = useState<string>('TÜMÜ');
  const [searchQuery, setSearchQuery] = useState('');

  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  // New Order State
  const [tableNumber, setTableNumber] = useState<string>('');
  const [draftItems, setDraftItems] = useState<OrderItemDraft[]>([]);
  const [notes, setNotes] = useState('');
  const [parentOrderId, setParentOrderId] = useState<string | null>(null);

  // Custom Item Input State (Özel İstek / Özel Ekleme)
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');

  // Item-by-item state for pre-addition custom notes typed inside catalog cards
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});

  // Mobile cart drawer sheet open state
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

  // Payment Modal State
  const [selectedOrderForPayment, setSelectedOrderForPayment] = useState<any | null>(null);
  const [paymentTab, setPaymentTab] = useState<'full' | 'split_equal' | 'split_items'>('full');
  
  // Full Payment & Change Calculator State
  const [cashGiven, setCashGiven] = useState<string>('');
  
  // Equal Split State
  const [personCount, setPersonCount] = useState<number>(2);

  // Item-by-item Split State (selected draft item indices or IDs to pay)
  const [selectedItemIndices, setSelectedItemIndices] = useState<number[]>([]);

  useEffect(() => {
    fetchData();

    const eventSource = new EventSource('/api/events');
    eventSource.onmessage = () => {
      fetchData();
    };
    return () => eventSource.close();
  }, []);

  const fetchData = async () => {
    const [menu, ordersData] = await Promise.all([
      api.getMenu(),
      api.getOrders()
    ]);
    setMenuItems(menu);
    setOrders(ordersData);
  };

  // Sound chime when order is sent to kitchen
  const playSendOrderSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;

      // Note 1 (C5)
      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now);
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      // Note 2 (E5)
      const osc2 = audioCtx.createOscillator();
      const gain2 = audioCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659.25, now + 0.12);
      gain2.gain.setValueAtTime(0.35, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
      osc2.connect(gain2);
      gain2.connect(audioCtx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.45);

      // Note 3 (G5)
      const osc3 = audioCtx.createOscillator();
      const gain3 = audioCtx.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(783.99, now + 0.24);
      gain3.gain.setValueAtTime(0.4, now + 0.24);
      gain3.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
      osc3.connect(gain3);
      gain3.connect(audioCtx.destination);
      osc3.start(now + 0.24);
      osc3.stop(now + 0.6);
    } catch (e) {
      // Audio context fallback
    }
  };

  // Add individual item instance to draft (allowing distinct customizations per item)
  const handleAddItem = (item: any, customizationText?: string, noteText?: string) => {
    const newDraftId = 'draft_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    setDraftItems(prev => [
      ...prev,
      {
        draftId: newDraftId,
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        customizations: customizationText ? [customizationText] : [],
        note: noteText || ''
      }
    ]);
  };

  // Remove a single item instance by draftId
  const handleRemoveDraftItem = (draftId: string) => {
    setDraftItems(prev => prev.filter(p => p.draftId !== draftId));
  };

  // Toggle ingredient exclusion tag for a specific item instance
  const handleToggleDraftCustomization = (draftId: string, tag: string) => {
    setDraftItems(prev => prev.map(item => {
      if (item.draftId !== draftId) return item;
      const current = item.customizations || [];
      const updated = current.includes(tag) 
        ? current.filter(t => t !== tag) 
        : [...current, tag];
      return { ...item, customizations: updated };
    }));
  };

  // Update item-specific note
  const handleUpdateDraftNote = (draftId: string, noteText: string) => {
    setDraftItems(prev => prev.map(item => {
      if (item.draftId !== draftId) return item;
      return { ...item, note: noteText };
    }));
  };

  // Add Special Custom Request / Addition to Order
  const handleAddCustomRequest = (e: FormEvent) => {
    e.preventDefault();
    if (!customItemName.trim() || !customItemPrice) return;

    const priceNum = parseFloat(customItemPrice) || 0;
    const newDraftId = 'custom_' + Date.now();

    setDraftItems(prev => [
      ...prev,
      {
        draftId: newDraftId,
        menuItemId: newDraftId,
        name: `★ ${customItemName.trim()}`,
        price: priceNum,
        quantity: 1,
        customizations: [],
        note: ''
      }
    ]);

    setCustomItemName('');
    setCustomItemPrice('');
  };

  const totalAmount = draftItems.reduce((sum, item) => sum + item.price, 0);

  const handleSubmitOrder = async () => {
    if (!tableNumber || draftItems.length === 0) return;

    // Play chime audio notification on order submit
    playSendOrderSound();

    await api.createOrder({
      tableNumber: parseInt(tableNumber),
      items: draftItems,
      totalAmount,
      notes,
      parentOrderId: parentOrderId || undefined,
      isAdditional: parentOrderId ? true : undefined
    });

    setTableNumber('');
    setDraftItems([]);
    setNotes('');
    setParentOrderId(null);
    setIsMobileCartOpen(false);
    setActiveTab('active');
  };

  const handleAddItemsToOrder = (order: any) => {
    // Parent order ID is either order.id itself (if not additional) or order.parentOrderId (if already additional)
    const pId = order.isAdditional ? order.parentOrderId : order.id;
    setParentOrderId(pId);
    setTableNumber(order.tableNumber.toString());
    setActiveTab('new');
    setIsMobileCartOpen(false);
  };

  const activeOrders = orders.filter(o => !['completed', 'paid'].includes(o.status));

  const getMappedCategory = (cat: string) => {
    const c = (cat || '').toUpperCase();
    if (c === 'KAHVE' || c === 'SICAK İÇECEKLER' || c === 'SICAK' || c === 'SICAK ICECEKLER') {
      return 'SICAK İÇECEKLER';
    }
    if (c === 'SOĞUK İÇECEKLER' || c === 'SOĞUK' || c === 'SOGUK ICECEKLER') {
      return 'SOĞUK İÇECEKLER';
    }
    return 'YEMEKLER';
  };

  // Only three categories + TÜMÜ
  const categories = ['TÜMÜ', 'YEMEKLER', 'SOĞUK İÇECEKLER', 'SICAK İÇECEKLER'];

  const filteredMenuItems = menuItems.filter(item => {
    const itemMappedCategory = getMappedCategory(item.category);
    const matchesCategory = selectedCategory === 'TÜMÜ' || itemMappedCategory === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Open Payment Modal
  const handleOpenPaymentModal = (order: any) => {
    // Find the real parent
    const parentOrder = order.isAdditional 
      ? orders.find(o => o.id === order.parentOrderId) || order 
      : order;
      
    // Find all additional orders
    const additionalOrders = orders.filter(o => o.parentOrderId === parentOrder.id);
    
    const isParentPaid = ['paid', 'completed'].includes(parentOrder.status);
    
    // Unpaid orders to settle
    const unpaidOrders = [];
    if (!isParentPaid) {
      unpaidOrders.push(parentOrder);
    }
    additionalOrders.forEach(ao => {
      if (!['paid', 'completed'].includes(ao.status)) {
        unpaidOrders.push(ao);
      }
    });
    
    // Combined items
    const combinedItems: any[] = [];
    unpaidOrders.forEach(uo => {
      uo.items.forEach((item: any) => {
        combinedItems.push({
          ...item,
          orderId: uo.id // Keep track of which order it came from for partial payments
        });
      });
    });
    
    const unpaidTotal = unpaidOrders.reduce((sum, uo) => sum + uo.totalAmount, 0);
    
    // Create a virtual unified order object
    const unifiedOrder = {
      ...parentOrder, // Inherit table number, number etc.
      id: parentOrder.id, // Parent ID is the main reference
      items: combinedItems,
      totalAmount: unpaidTotal,
      originalUnpaidTotal: unpaidTotal,
      isParentPaid,
      unpaidOrderIds: unpaidOrders.map(uo => uo.id), // All IDs that will be marked as paid
      parentOrderAmount: parentOrder.totalAmount,
      additionalOrdersAmount: additionalOrders.reduce((sum, o) => sum + o.totalAmount, 0),
      additionalUnpaidAmount: additionalOrders.filter(o => !['paid', 'completed'].includes(o.status)).reduce((sum, o) => sum + o.totalAmount, 0)
    };
    
    setSelectedOrderForPayment(unifiedOrder);
    setPaymentTab('full');
    setCashGiven('');
    setPersonCount(2);
    setSelectedItemIndices([]);
  };

  // Process Full Payment
  const handleCompleteFullPayment = async (paymentMethod: 'cash' | 'card') => {
    if (!selectedOrderForPayment) return;
    const idsToPay = selectedOrderForPayment.unpaidOrderIds || [selectedOrderForPayment.id];
    await Promise.all(idsToPay.map((id: string) => 
      api.updateOrderStatus(id, 'paid', paymentMethod)
    ));
    setSelectedOrderForPayment(null);
    fetchData();
  };

  // Process Equal Split Partial Payment (e.g. 1 Person's share)
  const handlePayEqualShare = async (paymentMethod: 'cash' | 'card') => {
    if (!selectedOrderForPayment || personCount <= 0) return;
    
    const perPersonShare = selectedOrderForPayment.totalAmount / personCount;
    const remainingAmount = Math.max(0, selectedOrderForPayment.totalAmount - perPersonShare);

    if (remainingAmount <= 1) {
      // Bill fully cleared
      const idsToPay = selectedOrderForPayment.unpaidOrderIds || [selectedOrderForPayment.id];
      await Promise.all(idsToPay.map((id: string) => 
        api.updateOrderStatus(id, 'paid', paymentMethod)
      ));
    } else {
      // Update the main unpaid order total
      const mainId = selectedOrderForPayment.unpaidOrderIds?.[0] || selectedOrderForPayment.id;
      const mainOrder = orders.find(o => o.id === mainId);
      if (mainOrder) {
        const newMainTotal = Math.max(0, mainOrder.totalAmount - perPersonShare);
        await api.updateOrder(mainId, {
          totalAmount: newMainTotal,
          status: 'waiting_payment'
        });
      }
    }

    // Adjust person count if > 1
    if (personCount > 1) {
      setPersonCount(personCount - 1);
      setSelectedOrderForPayment((prev: any) => ({
        ...prev,
        totalAmount: remainingAmount
      }));
    } else {
      setSelectedOrderForPayment(null);
    }

    fetchData();
  };

  // Process Selected Items Payment
  const handlePaySelectedItems = async (paymentMethod: 'cash' | 'card') => {
    if (!selectedOrderForPayment || selectedItemIndices.length === 0) return;

    const currentItems = [...selectedOrderForPayment.items];
    const remainingItems = currentItems.filter((_, idx) => !selectedItemIndices.includes(idx));

    if (remainingItems.length === 0) {
      const idsToPay = selectedOrderForPayment.unpaidOrderIds || [selectedOrderForPayment.id];
      await Promise.all(idsToPay.map((id: string) => 
        api.updateOrderStatus(id, 'paid', paymentMethod)
      ));
      setSelectedOrderForPayment(null);
    } else {
      // Update each order with its remaining items and update its total amount
      const unpaidOrderIds = selectedOrderForPayment.unpaidOrderIds || [selectedOrderForPayment.id];
      
      for (const orderId of unpaidOrderIds) {
        const orderRemainingItems = remainingItems.filter(item => item.orderId === orderId || (!item.orderId && orderId === selectedOrderForPayment.id));
        const orderNewTotal = orderRemainingItems.reduce((acc, item) => acc + (item.price * (item.quantity || 1)), 0);
        
        if (orderRemainingItems.length === 0) {
          // If this specific order has no remaining items, mark it as paid!
          await api.updateOrderStatus(orderId, 'paid', paymentMethod);
        } else {
          // Otherwise, update it with remaining items
          await api.updateOrder(orderId, {
            items: orderRemainingItems,
            totalAmount: orderNewTotal,
            status: 'waiting_payment'
          });
        }
      }
      setSelectedOrderForPayment(null);
    }

    fetchData();
  };

  return (
    <div className={cn(
      "flex flex-col w-full max-w-full h-full overflow-hidden overflow-x-hidden transition-colors duration-300 relative",
      isDark ? "bg-slate-950 text-slate-100" : "bg-stone-100 text-stone-900"
    )}>
      {/* Top Navigation Header Bar */}
      <div className={cn(
        "px-3 md:px-6 py-2 md:py-3 border-b flex justify-between items-center gap-2 md:gap-3 shadow-sm z-20 shrink-0",
        isDark ? "bg-slate-900 border-slate-800" : "bg-white border-stone-200"
      )}>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setActiveTab('new')}
            className={cn(
              "px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl font-black text-[11px] sm:text-xs md:text-sm transition-all flex items-center gap-1 sm:gap-2 shadow-sm",
              activeTab === 'new' 
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/20" 
                : isDark ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            )}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Sipariş Al
          </button>
          <button
            onClick={() => setActiveTab('active')}
            className={cn(
              "px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl font-black text-[11px] sm:text-xs md:text-sm transition-all flex items-center gap-1 sm:gap-2 shadow-sm relative",
              activeTab === 'active' 
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/20" 
                : isDark ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            )}
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Aktif Masalar
            {activeOrders.length > 0 && (
              <span className="bg-rose-500 text-white text-[9px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-black animate-pulse">
                {activeOrders.length}
              </span>
            )}
          </button>
        </div>

        {/* Quick table indicator if draft items exist */}
        {draftItems.length > 0 && (
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-black text-amber-500 bg-amber-500/10 px-2.5 py-1.5 rounded-xl border border-amber-500/20">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{draftItems.length} Ürün Seçildi</span>
          </div>
        )}
      </div>

      {activeTab === 'new' && (
        <div className="flex-1 w-full max-w-full min-w-0 overflow-hidden flex flex-col md:flex-row relative">
          
          {/* Left Column: Menu Item Selection Catalog */}
          <div className="flex-1 w-full max-w-full min-w-0 p-2 sm:p-5 overflow-y-auto overflow-x-hidden space-y-3 pb-24 md:pb-5">
            
            {/* ADDITIONAL ORDER (EK SİPARİŞ) ALERT BANNER */}
            {parentOrderId && (
              <div className={cn(
                "p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-bold transition-all animate-pulse",
                isDark ? "bg-amber-950/40 border-amber-500/30 text-amber-300" : "bg-amber-50 border-amber-300 text-amber-800"
              )}>
                <div className="flex items-center gap-2">
                  <span className="text-base">🔴</span>
                  <div>
                    <span className="font-black block text-[13px] sm:text-sm">Masa #{tableNumber} - EK SİPARİŞ</span>
                    <span className="opacity-80 text-[10px] sm:text-xs">Seçeceğiniz ürünler bu masanın mevcut faturasına eklenecektir.</span>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setParentOrderId(null);
                    setTableNumber('');
                  }}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0 shadow-sm"
                >
                  Normal Siparişe Dön
                </button>
              </div>
            )}

            {/* SPECIAL CUSTOM REQUEST / ADDITION INPUT CARD */}
            <div className={cn(
              "p-3 sm:p-4 rounded-2xl border shadow-sm relative overflow-hidden",
              isDark ? "bg-amber-950/20 border-amber-900/50" : "bg-amber-50/50 border-amber-100"
            )}>
              <div className="flex items-center gap-1.5 mb-2 text-amber-600 dark:text-amber-400 font-black text-[10px] sm:text-xs uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Özel Sipariş / Ekstra İstek Ekle</span>
              </div>

              <form onSubmit={handleAddCustomRequest} className="flex flex-col sm:flex-row gap-2 w-full max-w-full">
                <input 
                  type="text"
                  placeholder="İstek adını girin (Örn: Ekstra Sos, Çift Peynir, Soslu Ekmek)"
                  value={customItemName}
                  onChange={e => setCustomItemName(e.target.value)}
                  className={cn(
                    "w-full sm:flex-1 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border text-[11px] sm:text-xs font-bold outline-none focus:ring-2 focus:ring-amber-500",
                    isDark ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-stone-200 text-stone-900"
                  )}
                />
                <div className="flex gap-2 w-full sm:w-auto">
                  <input 
                    type="number"
                    placeholder="Fiyat (₺)"
                    min="0"
                    value={customItemPrice}
                    onChange={e => setCustomItemPrice(e.target.value)}
                    className={cn(
                      "w-20 sm:w-24 px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl border text-[11px] sm:text-xs font-black text-center outline-none focus:ring-2 focus:ring-amber-500",
                      isDark ? "bg-slate-900 border-slate-800 text-amber-300" : "bg-white border-stone-200 text-stone-900"
                    )}
                  />
                  <button
                    type="submit"
                    disabled={!customItemName.trim() || !customItemPrice}
                    className="flex-1 sm:px-4 sm:py-2.5 bg-amber-500 text-white rounded-xl font-black text-[11px] sm:text-xs hover:bg-amber-600 disabled:opacity-40 transition-all shrink-0 shadow-md shadow-amber-500/20"
                  >
                    + Siparişe Ekle
                  </button>
                </div>
              </form>
            </div>

            {/* Search Bar & Category Tabs */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-stone-400" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Ürün ara... (Kola, Ayran, Köfte, Tost)"
                  className={cn(
                    "w-full pl-9 pr-3 py-2 rounded-xl sm:rounded-2xl border font-bold text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500",
                    isDark ? "bg-slate-900 border-slate-800" : "bg-white border-stone-200"
                  )}
                />
              </div>

              {/* Category Pills */}
              <div className="grid grid-cols-4 gap-1 w-full max-w-full">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "px-1 py-1.5 rounded-lg sm:rounded-xl font-black text-[8.5px] sm:text-[11px] uppercase tracking-tight whitespace-normal break-words text-center leading-tight flex items-center justify-center min-h-[36px] sm:min-h-0 transition-all shadow-sm",
                      selectedCategory === cat 
                        ? "bg-amber-500 text-white shadow-amber-500/30" 
                        : isDark ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-white text-stone-600 hover:bg-stone-200"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Products List Catalog */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-full">
              {filteredMenuItems.map(item => {
                const addedCount = draftItems.filter(d => d.menuItemId === item.id).length;

                return (
                  <div
                    key={item.id}
                    className={cn(
                      "p-2.5 sm:p-3.5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all",
                      isDark ? "bg-slate-900 border-slate-800" : "bg-white border-stone-200/90",
                      addedCount > 0 && "ring-2 ring-amber-500 border-amber-500"
                    )}
                  >
                    {/* Item Title & Price Row */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <span className="text-[9px] font-black uppercase text-stone-400 block tracking-wider leading-none mb-0.5">
                          {getMappedCategory(item.category)}
                        </span>
                        <h4 className="font-extrabold text-xs sm:text-sm md:text-base leading-tight truncate">
                          {item.name}
                        </h4>
                      </div>
                      <div className="text-amber-500 font-black text-xs sm:text-sm md:text-base shrink-0">
                        {formatCurrency(item.price)}
                      </div>
                    </div>

                    {/* Pre-Add Note/Customization Input field */}
                    <div className="mt-2">
                      <input 
                        type="text"
                        placeholder="Not / İstek (örn: Acısız, Soslu)"
                        value={itemNotes[item.id] || ''}
                        onChange={e => setItemNotes(prev => ({ ...prev, [item.id]: e.target.value }))}
                        className={cn(
                          "w-full px-2.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-bold border outline-none focus:ring-2 focus:ring-amber-500/50 transition-all",
                          isDark 
                            ? "bg-slate-950 border-slate-800 text-white placeholder-slate-600 focus:border-amber-500/50" 
                            : "bg-stone-50 border-stone-200 text-stone-900 placeholder-stone-400 focus:border-amber-500/50"
                        )}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const noteText = itemNotes[item.id] || '';
                            handleAddItem(item, undefined, noteText);
                            setItemNotes(prev => ({ ...prev, [item.id]: '' }));
                          }
                        }}
                      />
                    </div>

                    {/* Quick Add Buttons */}
                    <div className="flex items-center justify-between gap-1.5 mt-2.5 pt-2 border-t border-stone-200/10">
                      <span className="text-[9px] sm:text-[10px] font-extrabold text-stone-400">
                        {addedCount > 0 ? `${addedCount} Adet` : 'Tıkla & Ekle'}
                      </span>

                      <button
                        onClick={() => {
                          const noteText = itemNotes[item.id] || '';
                          handleAddItem(item, undefined, noteText);
                          setItemNotes(prev => ({ ...prev, [item.id]: '' }));
                        }}
                        className="px-2.5 sm:px-3 py-1.5 rounded-lg sm:rounded-xl bg-amber-500 text-white flex items-center gap-1 font-extrabold text-[10px] sm:text-xs hover:bg-amber-600 transition-all shadow-md shadow-amber-500/20 active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ekle</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Order Cart Drawer for Desktop / Collapsible for Mobile */}
          <div className={cn(
            "w-full md:w-96 border-t md:border-t-0 md:border-l flex flex-col shadow-2xl z-30 transition-all duration-300",
            isDark ? "bg-slate-900 border-slate-800" : "bg-white border-stone-200",
            "fixed md:relative bottom-0 left-0 right-0 max-h-[85vh] md:max-h-none",
            !isMobileCartOpen && "translate-y-full md:translate-y-0"
          )}>
            
            {/* Table Number & Drawer Header */}
            <div className="p-3.5 border-b border-stone-200/20 bg-amber-500/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex-1">
                <label className="block text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
                  {parentOrderId ? "🔒 Masa Numarası (Kilitli)" : "Masa Numarası"}
                </label>
                <input
                  type="number"
                  value={tableNumber}
                  disabled={parentOrderId !== null}
                  onChange={e => setTableNumber(e.target.value)}
                  className={cn(
                    "w-full px-3 py-2 rounded-xl border-2 font-black text-lg outline-none focus:ring-2 focus:ring-amber-500 text-center transition-all",
                    parentOrderId 
                      ? "bg-stone-100 dark:bg-slate-800 text-stone-400 dark:text-slate-500 border-stone-300 dark:border-slate-700 cursor-not-allowed opacity-80" 
                      : isDark ? "bg-slate-800 border-amber-500/40 text-amber-300" : "bg-white border-amber-300 text-stone-900"
                  )}
                  placeholder="Masa No (Örn: 3)"
                />
              </div>

              {/* Mobile Close Sheet Button */}
              <button 
                onClick={() => setIsMobileCartOpen(false)}
                className="md:hidden p-2 text-stone-400 hover:text-stone-900"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Selected Items List (Individual customizable items) */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[160px]">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-black uppercase tracking-wider text-stone-400">
                  Sipariş Detayı ({draftItems.length} Parça)
                </h3>
                {draftItems.length > 0 && (
                  <button 
                    onClick={() => setDraftItems([])} 
                    className="text-[10px] font-black text-rose-500 hover:underline"
                  >
                    Temizle
                  </button>
                )}
              </div>
              
              {draftItems.length === 0 ? (
                <div className="text-center text-stone-400 py-10 font-bold text-xs">
                  Henüz sepete ürün eklenmedi
                </div>
              ) : (
                draftItems.map((item, index) => (
                  <div key={item.draftId} className="p-3 rounded-2xl bg-stone-50 dark:bg-slate-800/90 border border-stone-200/30 space-y-2 relative shadow-sm">
                    {/* Item Title, Price & Delete */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-black uppercase text-amber-500">
                          #{index + 1} Ürün
                        </span>
                        <h4 className="font-extrabold text-xs sm:text-sm">{item.name}</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-amber-500">{formatCurrency(item.price)}</span>
                        <button
                          onClick={() => handleRemoveDraftItem(item.draftId)}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                          title="Ürünü Çıkar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Individual Custom Exclusions (Soğansız, Domatessiz...) */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-extrabold text-stone-400 uppercase">Malzeme Çıkar / Ekle:</span>
                      <div className="flex flex-wrap gap-1">
                        {['Soğansız', 'Domatessiz', 'Soslu', 'Acılı', 'Peynirli'].map(tag => {
                          const isSelected = item.customizations?.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => handleToggleDraftCustomization(item.draftId, tag)}
                              className={cn(
                                "px-2 py-0.5 rounded-lg text-[10px] transition-all font-black border",
                                isSelected 
                                  ? "bg-rose-500 text-white border-rose-600 shadow-sm" 
                                  : isDark 
                                    ? "bg-slate-900 text-slate-400 border-slate-700 hover:text-white" 
                                    : "bg-white text-stone-600 border-stone-200 hover:bg-stone-100"
                              )}
                            >
                              {isSelected ? `❌ ${tag}` : `+ ${tag}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Specific Item Note */}
                    <div>
                      <input 
                        type="text"
                        placeholder="Özel istek (Örn: Az pişmiş, ayrı tabakta)"
                        value={item.note || ''}
                        onChange={e => handleUpdateDraftNote(item.draftId, e.target.value)}
                        className={cn(
                          "w-full px-2.5 py-1 rounded-xl text-[11px] font-bold border outline-none focus:ring-1 focus:ring-amber-500",
                          isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-stone-200 text-stone-900"
                        )}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Overall Notes & Send Bar */}
            <div className="p-3.5 border-t border-stone-200/20 space-y-2.5 shrink-0">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                  Mutfak Genel Notu
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className={cn(
                    "w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-amber-500",
                    isDark ? "bg-slate-800 border-slate-700" : "bg-stone-50 border-stone-200"
                  )}
                  placeholder="Hızlı hazırlansın, ekstra peçete..."
                />
              </div>

              <div className="flex justify-between items-center pt-1">
                <span className="text-xs font-black uppercase tracking-wider text-stone-400">Toplam Tutar</span>
                <span className="text-xl font-black text-amber-500">{formatCurrency(totalAmount)}</span>
              </div>

              <button
                onClick={handleSubmitOrder}
                disabled={!tableNumber || draftItems.length === 0}
                className="w-full py-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white rounded-2xl font-black text-sm hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-xl shadow-amber-500/30 active:scale-95 transition-all"
              >
                <Volume2 className="w-4 h-4" />
                <Send className="w-4 h-4" />
                MUTFAĞA GÖNDER
              </button>
            </div>
          </div>

          {/* Floating Mobile Cart Summary Bar */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 p-3 bg-slate-900 border-t border-slate-800 text-white z-20 flex items-center justify-between gap-3 shadow-2xl">
            <div>
              <span className="text-[10px] uppercase font-black text-amber-400 block">
                {draftItems.length} Ürün Seçildi
              </span>
              <span className="text-lg font-black text-white">{formatCurrency(totalAmount)}</span>
            </div>

            <button
              onClick={() => setIsMobileCartOpen(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/30"
            >
              <span>Siparişi İncele</span>
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>

        </div>
      )}

      {/* ACTIVE TABLES TAB */}
      {activeTab === 'active' && (
        <div className="flex-1 p-2.5 sm:p-6 overflow-y-auto">
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {activeOrders.map(order => (
              <div 
                key={order.id} 
                className={cn(
                  "rounded-2xl sm:rounded-3xl border p-3.5 sm:p-5 flex flex-col shadow-md hover:shadow-lg transition-all relative overflow-hidden",
                  isDark ? "bg-slate-900 border-slate-800" : "bg-white border-stone-200"
                )}
              >
                {order.isAdditional && (
                  <div className="absolute top-0 right-0 bg-amber-500 text-white font-black text-[9px] px-2 py-0.5 rounded-bl-xl tracking-wider uppercase animate-pulse">
                    Ek Sipariş
                  </div>
                )}

                <div className="flex justify-between items-start mb-2.5 pb-2.5 border-b border-stone-200/20">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black tracking-tight">Masa #{order.tableNumber}</h3>
                    <p className="text-[10px] sm:text-xs font-bold text-stone-400 flex items-center gap-1.5">
                      Sipariş: #{order.orderNumber}
                      {order.isAdditional && <span className="text-amber-500 font-extrabold text-[9px] bg-amber-500/10 px-1.5 py-0.2 rounded-md">Ek</span>}
                    </p>
                  </div>
                  <span className={cn(
                    "px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-sm shrink-0",
                    order.status === 'new' && "bg-blue-500 text-white",
                    order.status === 'preparing' && "bg-amber-500 text-white",
                    order.status === 'ready' && "bg-emerald-500 text-white animate-pulse",
                    order.status === 'waiting_payment' && "bg-purple-600 text-white"
                  )}>
                    {order.status === 'new' && 'Yeni'}
                    {order.status === 'preparing' && 'Hazırlanıyor'}
                    {order.status === 'ready' && 'Hazır'}
                    {order.status === 'waiting_payment' && 'Hesap İstendi'}
                  </span>
                </div>

                <div className="flex-1 mb-3 space-y-2.5">
                  <ul className="space-y-1.5 text-xs font-bold">
                    {order.items.map((item: any, i: number) => (
                      <li key={i} className="flex flex-col border-b border-stone-200/5 pb-1">
                        <div className="flex justify-between items-center">
                          <span className="text-stone-800 dark:text-slate-200">{item.quantity || 1}x {item.name}</span>
                          <span className="text-stone-400 text-[11px] font-black">{formatCurrency(item.price * (item.quantity || 1))}</span>
                        </div>
                        {item.customizations && item.customizations.length > 0 && (
                          <div className="text-[9px] text-rose-500 font-extrabold mt-0.5">
                            ❌ {item.customizations.join(', ')}
                          </div>
                        )}
                        {item.note && (
                          <div className="text-[9px] text-amber-500 font-extrabold italic">
                            💬 {item.note}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <div className="mt-1.5 p-1.5 bg-rose-500/10 text-rose-500 rounded-lg text-[10px] sm:text-xs font-black border border-rose-500/10">
                      Not: {order.notes}
                    </div>
                  )}
                </div>

                <div className="border-t border-stone-200/20 pt-2.5 mt-auto space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[9px] font-black uppercase text-stone-400 block leading-none mb-0.5">Masa Toplamı</span>
                      <span className="font-black text-base sm:text-lg text-amber-500">{formatCurrency(order.totalAmount)}</span>
                    </div>

                    <div className="flex gap-1">
                      {order.status === 'ready' && (
                        <button 
                          onClick={() => api.updateOrderStatus(order.id, 'waiting_payment')}
                          className="px-2 py-1.5 bg-purple-600 text-white rounded-lg text-[10px] font-black shadow-sm hover:bg-purple-700 transition-colors"
                        >
                          Hesap İste
                        </button>
                      )}

                      <button 
                        onClick={() => handleOpenPaymentModal(order)}
                        className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg text-[10px] font-black flex items-center gap-1 shadow-sm hover:brightness-110 transition-all"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        Hesap & Ödeme
                      </button>
                    </div>
                  </div>

                  {/* QUICK ADD ITEMS TO THIS TABLE BUTTON */}
                  <button
                    onClick={() => handleAddItemsToOrder(order)}
                    className="w-full py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-black flex items-center justify-center gap-1 shadow-sm transition-all active:scale-95 border border-amber-600/20"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>➕ Sipariş Ekle</span>
                  </button>
                </div>
              </div>
            ))}

            {activeOrders.length === 0 && (
              <div className="col-span-full text-center py-16 text-stone-400 font-bold">
                Aktif sipariş bulunmuyor.
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAYMENT CALCULATOR & SPLIT BILL MODAL */}
      {selectedOrderForPayment && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={cn(
            "rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border flex flex-col max-h-[90vh]",
            isDark ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-stone-200 text-stone-900"
          )}>
            {/* Modal Header */}
            <div className="p-5 border-b border-stone-200/20 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/10 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                  <Calculator className="w-6 h-6 text-emerald-500" />
                  Masa #{selectedOrderForPayment.tableNumber} - Hesap & Ödeme
                </h3>
                <p className="text-xs font-bold text-stone-400">
                  Sipariş No: #{selectedOrderForPayment.orderNumber} • Toplam Tutar: <span className="text-emerald-500 font-black">{formatCurrency(selectedOrderForPayment.totalAmount)}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderForPayment(null)}
                className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-slate-800 text-stone-400"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Payment Options Tabs */}
            <div className={cn(
              "p-2 border-b flex gap-1 font-black text-xs shrink-0",
              isDark ? "bg-slate-950 border-slate-800" : "bg-stone-100 border-stone-200"
            )}>
              <button
                onClick={() => setPaymentTab('full')}
                className={cn(
                  "flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5",
                  paymentTab === 'full' 
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20" 
                    : "text-stone-500 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <Banknote className="w-4 h-4" />
                <span>Tam Ödeme & Para Üstü</span>
              </button>

              <button
                onClick={() => setPaymentTab('split_equal')}
                className={cn(
                  "flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5",
                  paymentTab === 'split_equal' 
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20" 
                    : "text-stone-500 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <Users className="w-4 h-4" />
                <span>Eşit Bölüşüm (Kişi Başı)</span>
              </button>

              <button
                onClick={() => setPaymentTab('split_items')}
                className={cn(
                  "flex-1 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5",
                  paymentTab === 'split_items' 
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20" 
                    : "text-stone-500 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <CheckSquare className="w-4 h-4" />
                <span>Tek Tek Ödeme (Parça)</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              
              {/* TAB 1: FULL PAYMENT & CHANGE CALCULATOR */}
              {paymentTab === 'full' && (
                <div className="space-y-5">
                  <div className="text-center p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-xs font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider block">Ödenecek Toplam Tutar</span>
                    <span className="text-3xl font-black text-emerald-500">{formatCurrency(selectedOrderForPayment.totalAmount)}</span>
                  </div>

                  {/* Cash Given & Change Calculation */}
                  <div className="space-y-3">
                    <label className="block text-xs font-black uppercase tracking-wider text-stone-400">
                      Müşteriden Alınan Nakit Miktarı (TL)
                    </label>
                    <input 
                      type="number" 
                      placeholder="Örn: 200, 500, 1000..."
                      value={cashGiven}
                      onChange={e => setCashGiven(e.target.value)}
                      className={cn(
                        "w-full px-4 py-3.5 rounded-2xl border-2 text-2xl font-black outline-none focus:ring-2 focus:ring-emerald-500 text-center",
                        isDark ? "bg-slate-800 border-slate-700 text-emerald-300" : "bg-stone-50 border-stone-200 text-stone-900"
                      )}
                    />

                    {/* Quick Shortcut Cash Buttons */}
                    <div className="flex flex-wrap gap-2 justify-center">
                      {[
                        selectedOrderForPayment.totalAmount,
                        50, 100, 200, 500, 1000
                      ].map((val, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCashGiven(val.toString())}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-400 font-extrabold text-xs transition-all border border-emerald-500/20"
                        >
                          {val === selectedOrderForPayment.totalAmount ? `Tam Tutar (${val}₺)` : `${val}₺`}
                        </button>
                      ))}
                    </div>

                    {/* Calculated Change To Return */}
                    {cashGiven && parseFloat(cashGiven) > 0 && (
                      <div className={cn(
                        "p-4 rounded-2xl border text-center space-y-1 transition-all",
                        parseFloat(cashGiven) >= selectedOrderForPayment.totalAmount 
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-500" 
                          : "bg-rose-500/10 border-rose-500/30 text-rose-500"
                      )}>
                        <span className="text-xs font-black uppercase tracking-wider block">
                          {parseFloat(cashGiven) >= selectedOrderForPayment.totalAmount ? 'VERİLECEK PARA ÜSTÜ' : 'Eksik Kalan Miktar'}
                        </span>
                        <span className="text-3xl font-black">
                          {formatCurrency(Math.abs(parseFloat(cashGiven) - selectedOrderForPayment.totalAmount))}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Payment Actions */}
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => handleCompleteFullPayment('cash')}
                      className="flex-1 py-4 bg-emerald-500 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 hover:brightness-110 active:scale-95 transition-all"
                    >
                      <Banknote className="w-5 h-5" />
                      Nakit İle Öde
                    </button>
                    <button
                      onClick={() => handleCompleteFullPayment('card')}
                      className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 hover:brightness-110 active:scale-95 transition-all"
                    >
                      <CreditCard className="w-5 h-5" />
                      Kart İle Öde
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: EQUAL SPLIT BILL (Kişi Başı Bölüşüm) */}
              {paymentTab === 'split_equal' && (
                <div className="space-y-5">
                  <div className="text-center p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20">
                    <span className="text-xs font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider block">Hesap Bölüşümü</span>
                    <span className="text-2xl font-black text-indigo-500">{formatCurrency(selectedOrderForPayment.totalAmount)}</span>
                  </div>

                  {/* Person Count Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-stone-400 text-center">
                      Kaç Kişi Hesabı Paylaşacak?
                    </label>
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPersonCount(Math.max(1, personCount - 1))}
                        className="w-10 h-10 rounded-2xl bg-stone-200 dark:bg-slate-800 text-stone-900 dark:text-white flex items-center justify-center font-black text-lg"
                      >
                        -
                      </button>
                      <span className="text-3xl font-black w-16 text-center text-amber-500">{personCount} Kişi</span>
                      <button
                        type="button"
                        onClick={() => setPersonCount(personCount + 1)}
                        className="w-10 h-10 rounded-2xl bg-stone-200 dark:bg-slate-800 text-stone-900 dark:text-white flex items-center justify-center font-black text-lg"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Calculated Amount Per Person */}
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-1">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                      Kişi Başı Düşen Miktar
                    </span>
                    <span className="text-3xl font-black text-amber-500">
                      {formatCurrency(selectedOrderForPayment.totalAmount / personCount)}
                    </span>
                  </div>

                  {/* Pay 1 Person Share Buttons */}
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-extrabold text-stone-400 block text-center uppercase">1 Kişinin Payını Öde:</span>
                    <div className="flex gap-3">
                      <button
                        onClick={() => handlePayEqualShare('cash')}
                        className="flex-1 py-3.5 bg-emerald-500 text-white rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition-all"
                      >
                        <Banknote className="w-4 h-4" />
                        1 Kişi Nakit Öde ({formatCurrency(selectedOrderForPayment.totalAmount / personCount)})
                      </button>
                      <button
                        onClick={() => handlePayEqualShare('card')}
                        className="flex-1 py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 hover:brightness-110 active:scale-95 transition-all"
                      >
                        <CreditCard className="w-4 h-4" />
                        1 Kişi Kart Öde ({formatCurrency(selectedOrderForPayment.totalAmount / personCount)})
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ITEM-BY-ITEM INDIVIDUAL PAY (Ürün Bazlı / Parça Ödeme) */}
              {paymentTab === 'split_items' && (
                <div className="space-y-4">
                  <div className="text-xs font-extrabold text-stone-400 uppercase tracking-wider">
                    Ödenmek İstenen Ürünleri Seçin:
                  </div>

                  {/* Item List with Checkboxes */}
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {selectedOrderForPayment.items.map((item: any, idx: number) => {
                      const isChecked = selectedItemIndices.includes(idx);
                      const itemTotal = item.price * (item.quantity || 1);

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            if (isChecked) {
                              setSelectedItemIndices(selectedItemIndices.filter(i => i !== idx));
                            } else {
                              setSelectedItemIndices([...selectedItemIndices, idx]);
                            }
                          }}
                          className={cn(
                            "p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all",
                            isChecked 
                              ? "bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500" 
                              : isDark ? "bg-slate-800 border-slate-700 hover:bg-slate-700" : "bg-stone-50 border-stone-200 hover:bg-stone-100"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-6 h-6 rounded-lg border-2 flex items-center justify-center font-black transition-colors",
                              isChecked ? "bg-emerald-500 border-emerald-500 text-white" : "border-stone-400"
                            )}>
                              {isChecked && <Check className="w-4 h-4" />}
                            </div>
                            <div>
                              <div className="font-extrabold text-sm">{item.quantity || 1}x {item.name}</div>
                              {item.customizations && item.customizations.length > 0 && (
                                <div className="text-[10px] text-rose-500 font-extrabold">❌ {item.customizations.join(', ')}</div>
                              )}
                            </div>
                          </div>
                          <span className="font-black text-amber-500 text-sm">{formatCurrency(itemTotal)}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Selected Items Total */}
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex justify-between items-center">
                    <span className="text-xs font-black uppercase text-emerald-600 dark:text-emerald-400">Seçilen Ürünlerin Miktarı</span>
                    <span className="text-2xl font-black text-emerald-500">
                      {formatCurrency(
                        selectedItemIndices.reduce((sum, idx) => {
                          const it = selectedOrderForPayment.items[idx];
                          return sum + (it ? it.price * (it.quantity || 1) : 0);
                        }, 0)
                      )}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2">
                    <button
                      disabled={selectedItemIndices.length === 0}
                      onClick={() => handlePaySelectedItems('cash')}
                      className="flex-1 py-3.5 bg-emerald-500 text-white rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 disabled:opacity-40 transition-all"
                    >
                      <Banknote className="w-4 h-4" />
                      Seçilenleri Nakit Öde
                    </button>
                    <button
                      disabled={selectedItemIndices.length === 0}
                      onClick={() => handlePaySelectedItems('card')}
                      className="flex-1 py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-40 transition-all"
                    >
                      <CreditCard className="w-4 h-4" />
                      Seçilenleri Kart Öde
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
