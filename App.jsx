import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, Trash2, Calculator, DollarSign, Package, PieChart, 
  LayoutDashboard, ShoppingBag, Store, CheckCircle, 
  Image as ImageIcon, TrendingUp, ChevronLeft, Home,
  Lock, Mail, ScanFace, LogOut, Camera, Check, Info, Save, Minus, AlertTriangle, Download, Pencil, RotateCcw, Undo, XCircle, FileSpreadsheet, Calendar, ShoppingCart, BarChart3, X, ChevronRight, Search, Share2, Filter, Edit, Eye, EyeOff
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection, onSnapshot, addDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import html2pdf from 'html2pdf.js';

// --- CONFIGURAÇÃO FIREBASE ---
const firebaseConfig = {
  apiKey: "AIzaSyCsN6o7gn_LRtMBVuYXHtcAJ-8WR4_PKuQ",
  authDomain: "bellagra-imports-b0d47.firebaseapp.com",
  projectId: "bellagra-imports-b0d47",
  storageBucket: "bellagra-imports-b0d47.firebasestorage.app",
  messagingSenderId: "730684714440",
  appId: "1:730684714440:web:215df4c380315dd51ae4fd"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'bellagra-imports-v1';

// --- FUNÇÃO AUXILIAR PARA DIVIDIR EM PÁGINAS DE 4 ITENS ---
const chunkArray = (arr, size) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

export default function App() {
  const mainContentRef = useRef(null);
  const scrollPositions = useRef({ home: 0, cadastrar: 0, catalogo: 0, dashboard: 0 });

  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(() => localStorage.getItem('bellagraRole') || 'none');
  const [activeScreen, setActiveScreen] = useState(() => localStorage.getItem('bellagraScreen') || 'home'); 

  useEffect(() => { localStorage.setItem('bellagraRole', userRole); }, [userRole]);
  useEffect(() => { localStorage.setItem('bellagraScreen', activeScreen); }, [activeScreen]);

  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [fixedCosts, setFixedCosts] = useState({ combustivel: '', alimentacao: '', estadia: '' });
  
  const [selectedPeriod, setSelectedPeriod] = useState('geral'); 
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [selectedTripReport, setSelectedTripReport] = useState('Todas'); 
  const [tripSearchTerm, setTripSearchTerm] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [sortBy, setSortBy] = useState('recent'); 
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]); 
  const [showCart, setShowCart] = useState(false);
  
  const [isTripActive, setIsTripActive] = useState(false);
  const [tripNumberInput, setTripNumberInput] = useState('');
  const [isCalculated, setIsCalculated] = useState(false);
  const [forceRecalculateAll, setForceRecalculateAll] = useState(false); 
  const [actionQtys, setActionQtys] = useState({});
  const [editingProductId, setEditingProductId] = useState(null);
  const [editFormData, setEditFormData] = useState({ sellingPrice: '', image: '', category: '', name: '', isNew: false });
  const [draftProducts, setDraftProducts] = useState([]);

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const getActionQty = (id) => actionQtys[id] !== undefined ? actionQtys[id] : 1;
  const updateActionQty = (id, delta) => setActionQtys(prev => ({ ...prev, [id]: Math.max(1, (parseInt(prev[id]) || 1) + delta) }));
  const handleActionQtyChange = (id, value) => setActionQtys(prev => ({ ...prev, [id]: value === '' ? '' : Math.max(1, parseInt(value.replace(/[^0-9]/g, '')) || 1) }));

  const changeTab = (newTab) => {
    if (mainContentRef.current) { scrollPositions.current[activeScreen] = mainContentRef.current.scrollTop; }
    setActiveScreen(newTab);
  };

  useEffect(() => {
    if (mainContentRef.current) {
      setTimeout(() => { mainContentRef.current.scrollTo(0, scrollPositions.current[activeScreen] || 0); }, 50);
    }
  }, [activeScreen]);

  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else { await signInAnonymously(auth); }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setTimeout(() => setIsInitializing(false), 1000); 
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const productsRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
    const salesRef = collection(db, 'artifacts', appId, 'public', 'data', 'sales');
    const unsubProducts = onSnapshot(productsRef, (snap) => {
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error(err));
    const unsubSales = onSnapshot(salesRef, (snap) => {
      setSales(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error(err));
    return () => { unsubProducts(); unsubSales(); };
  }, [user]);

  const dynamicCategories = useMemo(() => {
    const cats = new Set(['Todos']);
    products.forEach(p => { if (p.category) cats.add(p.category); });
    return Array.from(cats);
  }, [products]);

  const availableTripsForReport = useMemo(() => {
    const trips = new Set(['Todas']);
    products.forEach(p => trips.add(p.tripNumber || 'Avulsos'));
    return Array.from(trips).sort();
  }, [products]);

  const filteredAndSortedProducts = useMemo(() => {
    let list = products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchCat = (selectedCategory === 'Todos' || p.category === selectedCategory);
      const matchVis = userRole === 'admin' ? true : (p.isVisible !== false);
      return matchSearch && matchCat && matchVis;
    });
    
    return list.sort((a, b) => {
      const aEsgotado = parseInt(a.quantity) <= 0;
      const bEsgotado = parseInt(b.quantity) <= 0;
      if (aEsgotado && !bEsgotado) return 1;
      if (!aEsgotado && bEsgotado) return -1;
      if (sortBy === 'cheap') return (parseFloat(a.finalPrice) || 0) - (parseFloat(b.finalPrice) || 0);
      if (sortBy === 'expensive') return (parseFloat(b.finalPrice) || 0) - (parseFloat(a.finalPrice) || 0);
      if (sortBy === 'recent') {
        if (a.isNew && !b.isNew) return -1;
        if (!a.isNew && b.isNew) return 1;
        return 0;
      }
      return 0;
    });
  }, [products, selectedCategory, searchTerm, sortBy, userRole]);

  const analytics = useMemo(() => {
    const parseNum = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
    const filterFn = (dateStr) => {
      if (selectedPeriod === 'geral') return true;
      const now = new Date();
      const d = new Date(dateStr); d.setHours(0,0,0,0);
      if (selectedPeriod === 'hoje') return d.toDateString() === now.toDateString();
      if (selectedPeriod === '7dias') { const weekAgo = new Date(); weekAgo.setDate(now.getDate() - 7); return d >= weekAgo; }
      if (selectedPeriod === '30dias') { const monthAgo = new Date(); monthAgo.setDate(now.getDate() - 30); return d >= monthAgo; }
      if (selectedPeriod === 'custom' && dateRange.start) {
        const start = new Date(dateRange.start); start.setHours(0,0,0,0);
        const end = dateRange.end ? new Date(dateRange.end) : new Date(); end.setHours(23,59,59,999);
        return d >= start && d <= end;
      }
      return true;
    };

    const periodSales = sales.filter(s => {
      if (!filterFn(s.date)) return false;
      if (selectedTripReport !== 'Todas') {
        const productData = products.find(p => p.id === s.productId);
        const tripName = productData ? (productData.tripNumber || 'Avulsos') : 'Avulsos';
        if (tripName !== selectedTripReport) return false;
      }
      return true;
    });

    const totalRev = periodSales.reduce((a, b) => a + (b.type === 'sale' ? (b.unitSellingPrice * b.qty) : (b.type === 'return' ? -(b.unitSellingPrice * b.qty) : 0)), 0);
    const stockCost = products.reduce((a, b) => (selectedTripReport !== 'Todas' && (b.tripNumber || 'Avulsos') !== selectedTripReport) ? a : a + (parseNum(b.cost) * parseNum(b.quantity)), 0);
    const stockFixed = products.reduce((a, b) => (selectedTripReport !== 'Todas' && (b.tripNumber || 'Avulsos') !== selectedTripReport) ? a : a + ((parseNum(b.fixedCostProportionPerUnit) || 0) * parseNum(b.quantity)), 0);
    const histInv = periodSales.reduce((a, b) => a + (b.type === 'sale' ? (b.unitCost + b.unitFixedCost) * b.qty : (b.type === 'return' ? -((b.unitCost + b.unitFixedCost) * b.qty) : 0)), 0);
    const totalInvestment = stockCost + stockFixed + histInv;

    const groupedNetHistory = [];
    const netHistory = periodSales.filter(s => s.type === 'sale' || s.type === 'return');
    netHistory.forEach(s => {
      const dateStr = new Date(s.date).toLocaleDateString('pt-BR');
      const existing = groupedNetHistory.find(g => g.dateStr === dateStr && g.productId === s.productId);
      const sign = s.type === 'return' ? -1 : 1;
      if (existing) {
        existing.qty += s.qty * sign;
        existing.totalRevenue += (s.unitSellingPrice * s.qty) * sign;
        existing.netProfit += ((s.unitSellingPrice - s.unitCost - s.unitFixedCost) * s.qty) * sign;
      } else {
        groupedNetHistory.push({ ...s, qty: s.qty * sign, dateStr, totalRevenue: (s.unitSellingPrice * s.qty) * sign, netProfit: ((s.unitSellingPrice - s.unitCost - s.unitFixedCost) * s.qty) * sign });
      }
    });

    const ranking = products
      .filter(p => selectedTripReport === 'Todas' || (p.tripNumber || 'Avulsos') === selectedTripReport)
      .map(p => {
        const pSales = netHistory.filter(s => s.productId === p.id);
        return { name: p.name, profit: pSales.reduce((a, b) => a + b.netProfit, 0), sold: pSales.reduce((a,b) => a+b.qty, 0) };
      })
      .sort((a,b) => b.profit - a.profit).slice(0, 5);

    return { groupedHistory: groupedNetHistory, totalRev, totalInv: totalInvestment, balance: totalRev - totalInvestment, ranking };
  }, [products, sales, selectedPeriod, dateRange, selectedTripReport]);

  const toggleProductVisibility = async (e, p) => {
    e.stopPropagation();
    const prodRef = doc(db, 'artifacts', appId, 'public', 'data', 'products', p.id);
    await updateDoc(prodRef, { isVisible: p.isVisible === false ? true : false });
  };

  const handleAdminLogin = (e) => {
    if (e) e.preventDefault();
    if (loginPassword === 'GraBella') { setUserRole('admin'); setLoginError(false); setFailedAttempts(0); changeTab('cadastrar'); } 
    else {
      const attempts = failedAttempts + 1; setFailedAttempts(attempts); setLoginError(true);
      if (attempts >= 3) { setIsLocked(true); setTimeout(() => { setShowAdminLogin(false); setIsLocked(false); setFailedAttempts(0); setLoginPassword(''); }, 3500); }
    }
  };

  const handleGuestLogin = () => { setUserRole('guest'); changeTab('catalogo'); };
  const handleLogout = () => { setUserRole('none'); changeTab('home'); setShowAdminLogin(false); setCart([]); };

  const handleTransaction = async (product, type) => {
    const qty = parseInt(actionQtys[product.id]) || 1;
    if ((type === 'sale' || type === 'removal') && (parseInt(product.quantity) || 0) < qty) return;
    const prodRef = doc(db, 'artifacts', appId, 'public', 'data', 'products', product.id);
    const nextQty = (type === 'return' || type === 'add_stock') ? (parseInt(product.quantity) || 0) + qty : (parseInt(product.quantity) || 0) - qty;
    await updateDoc(prodRef, { quantity: nextQty.toString() });
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'sales'), {
      productId: product.id, name: product.name, type, qty, unitCost: parseFloat(product.cost) || 0,
      unitSellingPrice: (type === 'sale' || type === 'return') ? (parseFloat(product.finalPrice) || 0) : 0,
      unitFixedCost: parseFloat(product.fixedCostProportionPerUnit) || 0, date: new Date().toISOString()
    });
    setActionQtys(prev => ({ ...prev, [product.id]: 1 }));
  };

  const handleDeleteProduct = async (id) => {
    if (window.confirm("Deseja realmente excluir este item permanentemente do estoque?")) {
      try { await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', id)); } 
      catch (error) { console.error("Erro ao excluir:", error); alert("Erro ao excluir o item."); }
    }
  };

  const startEditing = (p) => { setEditingProductId(p.id); setEditFormData({ sellingPrice: p.finalPrice?.toString() || '', image: p.image || '', category: p.category || '', name: p.name || '', isNew: p.isNew || false }); };

  const saveEditing = async (id) => {
    const prodRef = doc(db, 'artifacts', appId, 'public', 'data', 'products', id);
    const newPrice = parseFloat(editFormData.sellingPrice.toString().replace(/,/g, '.').replace(/[^0-9.]/g, '')) || 0;
    await updateDoc(prodRef, { name: editFormData.name, category: editFormData.category, image: editFormData.image, sellingPrice: newPrice.toString(), finalPrice: newPrice, isNew: editFormData.isNew });
    setEditingProductId(null);
  };

  const handleImageUpload = (id, e, isDraft = false) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas'); const MAX_WIDTH = 800; const MAX_HEIGHT = 800;
          let width = img.width; let height = img.height;
          if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } }
          else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8); 
          if (isDraft) updateDraftItem(id, 'image', dataUrl); else setEditFormData(prev => ({ ...prev, image: dataUrl }));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const exportToExcel = () => {
    const headers = "Data;Produto;Qtd;Total Líquido;Lucro Líquido\n";
    const rows = analytics.groupedHistory.map(s => `${s.dateStr};${s.name};${s.qty};${s.totalRevenue.toFixed(2)};${s.netProfit.toFixed(2)}`).join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `bellagra_vendas_reais.csv`; link.click();
  };

  const startNewTripBatch = () => {
    setTripNumberInput('');
    setFixedCosts({ combustivel: '', alimentacao: '', estadia: '' });
    setDraftProducts([{ id: Date.now().toString(), name: '', cost: '', quantity: '1', category: '', sellingPrice: '', image: '', isNew: true, applyRateio: true, isSavedItem: false }]);
    setIsTripActive(true); setIsCalculated(false); setForceRecalculateAll(false);
  };

  const editExistingTrip = (tripName) => {
    const tripProducts = products.filter(p => (p.tripNumber || 'Avulsos') === tripName);
    if(tripProducts.length === 0) return;
    setTripNumberInput(tripName === 'Avulsos' ? '' : tripName);
    const savedFixedCosts = tripProducts[0].tripFixedCosts || { combustivel: '', alimentacao: '', estadia: '' };
    setFixedCosts(savedFixedCosts);
    const loadedDrafts = tripProducts.map(p => ({
      id: p.id, name: p.name, cost: p.cost, quantity: p.quantity, category: p.category || '',
      sellingPrice: p.sellingPrice, image: p.image || '', isNew: p.isNew || false,
      applyRateio: p.applyRateio !== false, isSavedItem: true, originalFixedCost: p.fixedCostProportionPerUnit || 0
    }));
    setDraftProducts(loadedDrafts);
    setIsTripActive(true); setIsCalculated(false); setForceRecalculateAll(false);
  };

  const updateDraftItem = (id, field, value) => { 
    setDraftProducts(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p)); 
  };

  const calculatedDrafts = useMemo(() => {
    const parse = (v) => parseFloat(v) || 0;
    const totalFixed = parse(fixedCosts.combustivel) + parse(fixedCosts.alimentacao) + parse(fixedCosts.estadia);
    const hasSavedItems = draftProducts.some(p => p.isSavedItem);
    const shouldCalculateRateio = !hasSavedItems || forceRecalculateAll || isCalculated;
    const rateioEligibleCost = shouldCalculateRateio ? draftProducts.reduce((sum, p) => p.applyRateio !== false ? sum + (parse(p.cost) * parse(p.quantity)) : sum, 0) : 0;

    return draftProducts.map(p => {
      const itemCost = parse(p.cost); const itemQty = parse(p.quantity); const lineCost = itemCost * itemQty;
      let fixedPerUn = 0;
      if (!shouldCalculateRateio) {
        fixedPerUn = p.isSavedItem ? (p.originalFixedCost || 0) : 0;
      } else {
        if (p.applyRateio !== false && rateioEligibleCost > 0 && itemQty > 0) {
          fixedPerUn = (totalFixed * (lineCost / rateioEligibleCost)) / itemQty;
        }
      }
      let mult = itemCost <= 100 ? 2.75 : (itemCost <= 500 ? 2.0 : 1.5);
      const suggested = (itemCost * mult) + fixedPerUn; 
      const currentSellingPrice = parse(p.sellingPrice); 
      const currentNetProfit = currentSellingPrice > 0 ? (currentSellingPrice - itemCost - fixedPerUn) : 0;
      return { ...p, suggestedPrice: suggested, fixedCostProportionPerUnit: fixedPerUn, multiplierText: mult + 'x', netProfit: currentNetProfit };
    });
  }, [draftProducts, fixedCosts, isTripActive, forceRecalculateAll, isCalculated]);

  const finalizeBatchRegistration = async () => {
    const productsRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
    for (const p of calculatedDrafts) {
      const finalPrice = parseFloat(p.sellingPrice) || p.suggestedPrice;
      const payload = { 
        name: p.name, cost: p.cost, quantity: p.quantity, category: p.category || 'Outros', 
        sellingPrice: finalPrice.toString(), finalPrice: finalPrice, 
        fixedCostProportionPerUnit: p.fixedCostProportionPerUnit, image: p.image, 
        status: 'registered', isNew: p.isNew, applyRateio: p.applyRateio !== false,
        tripNumber: tripNumberInput.trim() || 'Avulsos', tripFixedCosts: fixedCosts
      };
      if (products.some(existingP => existingP.id === p.id)) {
        const existingProd = products.find(existingP => existingP.id === p.id);
        payload.isVisible = existingProd.isVisible !== false; 
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', p.id), payload);
      } else {
        payload.isVisible = true; 
        await addDoc(productsRef, payload);
      }
    }
    setIsTripActive(false); setDraftProducts([]); setTripNumberInput('');
  };

  const inventoryTrips = useMemo(() => {
    const groups = {};
    products.forEach(p => {
      const t = p.tripNumber || 'Avulsos';
      if(!groups[t]) groups[t] = [];
      groups[t].push(p);
    });
    return groups;
  }, [products]);

  const addToCart = (p) => {
    setCart(prev => {
      const ex = prev.find(x => x.id === p.id);
      return ex ? prev.map(x => x.id === p.id ? { ...x, qty: x.qty + 1 } : x) : [...prev, { ...p, qty: 1 }];
    });
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(item => item.id !== id));
  const updateCartQty = (id, delta) => setCart(prev => prev.map(item => item.id === id ? { ...item, qty: Math.max(1, item.qty + delta) } : item));

  const sendWhatsAppOrder = () => {
    if (cart.length === 0) return;
    let msg = `✨ *PEDIDO BELLAGRA IMPORTS* ✨\n\n`; let total = 0;
    cart.forEach(item => { const line = item.finalPrice * item.qty; msg += `• ${item.qty}x *${item.name}* → *${formatCurrency(line)}*\n`; total += line; });
    msg += `\n💰 *TOTAL: ${formatCurrency(total)}*`;
    window.open(`https://wa.me/5515996116684?text=${encodeURIComponent(msg)}`, '_blank');
    setCart([]); setShowCart(false);
  };

  // --- NOVA LÓGICA DE GERAÇÃO DO PDF PARA NÃO TER CORTES ---
  const handleGenerateRealPDF = (target, action) => {
    setIsGeneratingPdf(true);
    setTimeout(async () => {
      const elementId = target === 'catalog' ? 'print-layout-catalog-capture' : 'print-layout-report-capture';
      const element = document.getElementById(elementId);
      const fileName = target === 'catalog' ? 'Catalogo_Bellagra.pdf' : 'Relatorio_Financeiro.pdf';
      
      // O truque da perfeição: Format [794, 1123] força o jsPDF a usar exatamente o tamanho do nosso div em píxeis
      const opt = {
        margin: 0,
        filename: fileName, 
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'px', format: [794, 1123], orientation: 'portrait' }
      };
      
      try {
        if (action === 'download') { await html2pdf().set(opt).from(element).save(); } 
        else if (action === 'share') {
          const pdfBlob = await html2pdf().set(opt).from(element).outputPdf('blob');
          const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Catálogo Bellagra Imports' }); } 
          else { await html2pdf().set(opt).from(element).save(); }
        }
      } catch (e) { console.error(e); } finally { setIsGeneratingPdf(false); }
    }, 800); 
  };

  const handleUndoLastAction = async (productId) => {
    const lastTx = [...sales].sort((a,b) => new Date(b.date) - new Date(a.date)).find(s => s.productId === productId);
    if (!lastTx) return;
    const prod = products.find(p => p.id === productId);
    const prodRef = doc(db, 'artifacts', appId, 'public', 'data', 'products', productId);
    let revertedQty = parseInt(prod.quantity) || 0;
    if (lastTx.type === 'sale' || lastTx.type === 'removal') revertedQty += lastTx.qty;
    else revertedQty = Math.max(0, revertedQty - lastTx.qty);
    await updateDoc(prodRef, { quantity: revertedQty.toString() });
    await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'sales', lastTx.id));
  };

  const handlePreOrderWhatsApp = (e, p) => {
    e.stopPropagation();
    if(window.confirm(`O produto "${p.name}" está esgotado. Deseja encomendar pelo WhatsApp?`)){ 
      const msg = `✨ *ENCOMENDA BELLAGRA IMPORTS* ✨\n\nOlá! Gostaria de encomendar o produto *${p.name}* (R$ ${formatCurrency(p.finalPrice)}) que vi esgotado no catálogo.`; 
      window.open(`https://wa.me/5515996116684?text=${encodeURIComponent(msg)}`, '_blank'); 
    }
  };

  const ProductCard = ({ p, out }) => (
    <div key={p.id} onClick={(e) => { if(out) { handlePreOrderWhatsApp(e, p); } else { setSelectedProduct(p); } }} className={`bg-white rounded-3xl overflow-hidden shadow-md border border-slate-100 flex flex-col h-full relative cursor-pointer active:scale-95 ${out ? 'grayscale opacity-70' : ''} ${p.isVisible === false ? 'opacity-60 bg-slate-100 ring-2 ring-red-400/30' : ''}`}>
      {userRole === 'admin' && (
        <button onClick={(e) => toggleProductVisibility(e, p)} className="absolute top-2 left-2 z-20 p-1.5 bg-white/80 backdrop-blur rounded-full shadow-sm text-[#541217] hover:bg-white transition-all">
          {p.isVisible !== false ? <Eye size={14}/> : <EyeOff size={14} className="text-red-500"/>}
        </button>
      )}
      {p.isNew && !out && <div className="absolute top-2 right-2 bg-yellow-400 text-[#541217] text-[7px] font-black px-2 py-0.5 rounded-full z-10 animate-pulse shadow-sm">NEW</div>}
      <div className="aspect-square relative overflow-hidden bg-slate-50">
        <img src={p.image || 'https://via.placeholder.com/400?text=Bellagra'} className="w-full h-full object-cover" alt="" />
        {out && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center font-black text-white text-center">
            <span className="text-[10px] uppercase tracking-widest mb-1">Esgotado</span>
            <span className="text-[6px] uppercase bg-white text-black px-2 py-1 rounded-full mt-1 border border-black">Toque para encomendar</span>
          </div>
        )}
      </div>
      <div className="p-3 flex flex-col flex-1">
        <h3 className="text-[10px] font-bold text-slate-800 line-clamp-1 uppercase tracking-tighter mb-1">{p.name}</h3>
        <div className="flex justify-between items-center mt-1">
           <p className="text-[13px] font-black text-[#541217]">{formatCurrency(p.finalPrice)}</p>
           {parseInt(p.quantity) === 1 && !out && (
             <span className="text-[8px] text-yellow-600 font-black uppercase animate-pulse">Última Unidade</span>
           )}
        </div>
        {userRole === 'guest' && !out && <button onClick={(e) => { e.stopPropagation(); addToCart(p); }} className="mt-auto w-full py-2 bg-[#541217] text-white text-[9px] font-black uppercase rounded-lg shadow-md active:bg-[#3d0d11] transition-all">Adicionar</button>}
        {userRole === 'guest' && out && <button onClick={(e) => handlePreOrderWhatsApp(e, p)} className="mt-auto w-full py-2 bg-slate-800 text-white text-[9px] font-black uppercase rounded-lg shadow-md active:bg-slate-900 transition-all">Encomendar</button>}
      </div>
    </div>
  );

  const renderHomeView = () => (
    <div className="flex flex-col items-center justify-between h-[100dvh] w-full bg-[#541217] text-white relative overflow-hidden pb-12 transition-all duration-700">
      <div className="absolute top-0 right-0 p-6 z-20">
        {!showAdminLogin && userRole !== 'admin' && <button onClick={() => setShowAdminLogin(true)} className="text-[10px] text-white/40 uppercase tracking-[0.3em] font-imports hover:text-white">Bellagra imports ltda.</button>}
      </div>
      <div className="flex flex-col items-center justify-center flex-1 z-10 pointer-events-none animate-in fade-in zoom-in duration-1000 mt-20">
          <span className="font-bellagra text-white text-[7.5rem] leading-none drop-shadow-2xl">Bellagra</span>
          <span className="font-imports text-white/80 text-[16px] tracking-[0.6em] mt-3 font-bold uppercase">Imports</span>
          <div className="mt-8 text-white opacity-40">✦</div>
      </div>
      <div className="w-full max-w-sm px-8 z-10 flex flex-col items-center justify-center gap-6 flex-1">
        {(!showAdminLogin || userRole === 'admin') ? (
          <button onClick={handleGuestLogin} className="w-full bg-white text-[#541217] font-black text-xs uppercase py-6 rounded-full shadow-2xl active:scale-95 transition-all">Acessar Catálogo</button>
        ) : (
          <div className="w-full relative animate-in fade-in zoom-in-95">
            {isLocked && <div className="absolute inset-0 bg-[#541217] z-50 flex flex-col items-center justify-center text-center p-8"><span className="text-6xl mb-4">🖕</span><h3 className="font-bold text-white uppercase">Acesso Negado</h3><p className="text-sm text-white/60 font-bold mt-2">Tente novamente em 7 dias</p></div>}
            <p className="text-white/40 text-[9px] uppercase tracking-widest font-bold text-center mb-4 font-imports">Acesso Administrativo</p>
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="relative"><Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={20} /><input type="password" placeholder="Senha Mestra" required disabled={isLocked} className="w-full bg-white/10 border border-white/20 text-white rounded-xl py-3.5 pl-12 pr-4 outline-none focus:bg-white/20 transition-all font-bold" value={loginPassword} onChange={e => { setLoginPassword(e.target.value); setLoginError(false); }} /></div>
              <button type="submit" disabled={isLocked} className="w-full bg-white text-[#541217] font-black py-4 rounded-xl shadow-lg uppercase text-[10px] tracking-widest active:scale-95">Entrar</button>
              <button type="button" onClick={() => setShowAdminLogin(false)} className="w-full text-white/40 text-[9px] py-2 uppercase font-bold tracking-widest">Voltar</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );

  const renderCatalogView = () => (
    <div className="flex flex-col h-[100dvh] w-full bg-white animate-in fade-in duration-500 overflow-hidden font-sans">
      <header className="bg-[#541217] text-white px-5 py-4 flex items-center justify-between shrink-0 sticky top-0 z-40 shadow-xl border-b border-white/5">
        <div className="flex flex-col"><span className="font-bellagra text-white text-3xl leading-none">Bellagra</span><span className="text-[10px] tracking-[0.2em] font-bold text-white/60 font-imports uppercase">Imports</span></div>
        <div className="flex items-center gap-4">
          {userRole === 'guest' && (
            <button onClick={() => setShowCart(true)} className="relative p-2.5 bg-white/10 rounded-full active:scale-90 transition-all border border-white/10">
              <ShoppingCart size={20}/><span className="absolute -top-1 -right-1 bg-white text-[#541217] text-[10px] font-black w-4 h-4 flex items-center justify-center rounded-full border-2 border-[#541217]">{cart.reduce((a,b) => a+b.qty, 0)}</span>
            </button>
          )}
          <button onClick={handleLogout} className="text-white/40 hover:text-white text-[10px] font-bold uppercase">Sair</button>
        </div>
      </header>
      <div className="bg-[#541217] px-4 pb-4 pt-1 z-30 shadow-md">
        <div className="relative mb-3"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={16} /><input type="text" placeholder="Encontre seu produto..." className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white outline-none placeholder:text-white/30" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">{dynamicCategories.map(c => (<button key={c} onClick={() => setSelectedCategory(c)} className={`px-4 py-1.5 rounded-full text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selectedCategory === c ? 'bg-white text-[#541217]' : 'bg-white/5 text-white/40 border border-white/5'}`}>{c}</button>))}</div>
        <div className="flex items-center gap-2 mt-1">
          <Filter size={10} className="text-white/40" />
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-transparent text-[8px] font-bold text-white/60 uppercase outline-none cursor-pointer">
            <option value="recent" className="bg-[#541217]">Novidades</option>
            <option value="cheap" className="bg-[#541217]">Menor Preço</option>
            <option value="expensive" className="bg-[#541217]">Maior Preço</option>
          </select>
        </div>
      </div>

      <main className="flex-1 overflow-y-auto p-4 pb-24 space-y-6 bg-slate-50/30">
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button onClick={() => handleGenerateRealPDF('catalog', 'download')} className="bg-white border border-slate-200 text-[#541217] py-3 rounded-2xl font-bold uppercase text-[9px] tracking-widest flex items-center justify-center gap-2 shadow-sm active:scale-95"><Download size={14}/> Baixar PDF</button>
          <button onClick={() => handleGenerateRealPDF('catalog', 'share')} className="bg-white border border-slate-200 text-blue-600 py-3 rounded-2xl font-bold uppercase text-[9px] tracking-widest flex items-center justify-center gap-2 shadow-sm active:scale-95"><Share2 size={14}/> Compartilhar PDF</button>
        </div>

        {selectedCategory === 'Todos' ? (
          <>
            <div className="grid grid-cols-2 gap-4">
               {filteredAndSortedProducts.filter(p => parseInt(p.quantity) > 0).map(p => <ProductCard key={p.id} p={p} out={false} />)}
            </div>
            {(() => {
              const esgotados = filteredAndSortedProducts.filter(p => parseInt(p.quantity) <= 0);
              if(esgotados.length === 0) return null;
              return (
                <div className="space-y-3 mt-8 pt-6 border-t border-slate-200">
                  <div className="flex items-center gap-3">
                    <h2 className="text-[10px] font-black uppercase text-slate-400 tracking-widest whitespace-nowrap">Encomendas (Esgotados)</h2>
                    <div className="h-[1px] w-full bg-slate-200"></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {esgotados.map(p => <ProductCard key={p.id} p={p} out={true} />)}
                  </div>
                </div>
              );
            })()}
          </>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {filteredAndSortedProducts.length === 0 ? <div className="col-span-2 text-center py-20 text-slate-300 italic uppercase text-[10px] font-bold tracking-widest">Nada encontrado</div> : filteredAndSortedProducts.map(p => <ProductCard key={p.id} p={p} out={parseInt(p.quantity) <= 0} />)}
          </div>
        )}
      </main>

      {selectedProduct && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md z-50 flex flex-col animate-in fade-in"><button onClick={() => setSelectedProduct(null)} className="absolute top-6 right-6 text-white p-2 bg-white/10 rounded-full z-50"><X size={24}/></button><div className="flex-1 overflow-y-auto"><img src={selectedProduct.image} className="w-full aspect-square object-cover shadow-2xl" alt=""/><div className="p-8 text-white bg-gradient-to-b from-transparent to-[#541217] -mt-10 relative"><div><span className="text-white/40 text-[10px] font-black uppercase tracking-widest">{selectedProduct.category}</span><h2 className="text-3xl font-imports font-bold mt-2">{selectedProduct.name}</h2></div><div className="flex items-center justify-between border-y border-white/10 py-5 my-5"><span className="text-3xl font-black">{formatCurrency(selectedProduct.finalPrice)}</span><span className="text-[10px] font-black uppercase text-emerald-400 tracking-widest">Disponível</span></div><p className="text-sm text-white/60 leading-relaxed italic">Curadoria exclusiva Bellagra Imports.</p></div></div>
        {userRole === 'guest' && (<div className="p-6 bg-[#541217] border-t border-white/5"><button onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); }} className="w-full bg-white text-[#541217] font-black py-4 rounded-2xl uppercase tracking-widest active:scale-95 shadow-2xl">Confirmar Seleção</button></div>)}
        </div>
      )}

      {showCart && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-end animate-in fade-in duration-300">
          <div className="w-[85%] bg-white h-full flex flex-col animate-in slide-in-from-right duration-500 shadow-2xl">
            <div className="bg-[#541217] p-5 text-white flex justify-between items-center"><h3 className="font-bold flex items-center gap-2 uppercase tracking-widest text-sm"><ShoppingCart size={18}/> Meu Carrinho</h3><button onClick={() => setShowCart(false)}><X size={24}/></button></div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cart.length === 0 ? <div className="text-center py-20 text-slate-400 italic text-sm font-bold uppercase">Carrinho Vazio</div> : cart.map(item => (
                <div key={item.id} className="flex gap-3 border-b border-slate-100 pb-3">
                  <img src={item.image} className="w-16 h-16 rounded-lg object-cover bg-slate-100" alt=""/>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-[10px] font-bold text-slate-800 truncate uppercase">{item.name}</h4>
                    <p className="text-xs text-[#541217] font-black">{formatCurrency(item.finalPrice)}</p>
                    <div className="flex items-center gap-4 mt-2">
                      <div className="flex items-center bg-slate-100 rounded-lg p-1">
                        <button onClick={() => updateCartQty(item.id, -1)} className="w-6 h-6 bg-white rounded shadow-sm text-slate-600">-</button>
                        <span className="w-8 text-center text-[10px] font-bold">{item.qty}</span>
                        <button onClick={() => updateCartQty(item.id, 1)} className="w-6 h-6 bg-white rounded shadow-sm text-slate-600">+</button>
                      </div>
                      <button onClick={() => removeFromCart(item.id)} className="text-red-500 text-[10px] font-bold uppercase underline">Excluir</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-5 border-t bg-slate-50">
              <div className="flex justify-between mb-4 font-imports"><span className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">Total Estimado</span><span className="text-lg font-black text-[#541217]">{formatCurrency(cart.reduce((acc, item) => acc + item.finalPrice * item.qty, 0))}</span></div>
              <button onClick={sendWhatsAppOrder} disabled={cart.length === 0} className="w-full bg-[#25D366] text-white py-4 rounded-xl font-bold uppercase shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:grayscale">Finalizar no WhatsApp <ChevronRight size={18}/></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderRegistrationView = () => (
    <div className="space-y-6 pb-24 animate-in slide-in-from-bottom-4">
      {isTripActive ? (
        <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-xl space-y-6">
          <div className="flex justify-between items-center"><h2 className="text-xs font-black uppercase text-[#541217]">Lançamento de Viagem</h2><button onClick={() => {setIsTripActive(false);}} className="text-slate-400"><X size={20}/></button></div>
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Identificação da Viagem</label>
            <input type="text" className="w-full font-black text-sm p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#541217] uppercase" placeholder="Ex: VIAGEM 05 - SP" value={tripNumberInput} onChange={e => setTripNumberInput(e.target.value)} />
          </div>
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl">
            <div className="grid grid-cols-3 gap-2">
              {['combustivel', 'alimentacao', 'estadia'].map(f => (
                <div key={f}><label className="text-[7px] font-bold uppercase text-slate-400 block mb-1">{f}</label><input type="text" className="w-full text-xs font-bold p-2 bg-white border border-slate-100 rounded-lg" value={fixedCosts[f]} onChange={e => { const v = e.target.value.replace(/[^0-9.]/g, ''); setFixedCosts(prev => ({...prev, [f]: v})); setIsCalculated(false); }} placeholder="0.00"/></div>
              ))}
            </div>
            {draftProducts.some(p => p.isSavedItem) ? (
              <button onClick={() => setForceRecalculateAll(!forceRecalculateAll)} className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase transition-all ${forceRecalculateAll ? 'bg-emerald-50 text-emerald-600' : 'bg-[#541217] text-white'}`}>
                {forceRecalculateAll ? '✓ Recálculo Geral Ativado' : 'Recalcular Tudo (Incluir novos)'}
              </button>
            ) : (
              <button onClick={() => setIsCalculated(true)} className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase transition-all ${isCalculated ? 'bg-emerald-50 text-emerald-600' : 'bg-[#541217] text-white'}`}>{isCalculated ? '✓ Rateio Aplicado' : 'Calcular Rateio'}</button>
            )}
          </div>
          <div className="space-y-4 mt-6">
            {calculatedDrafts.map((p) => (
              <div key={p.id} className="border border-slate-100 p-3 rounded-2xl bg-white space-y-3 shadow-sm relative overflow-hidden">
                {p.isSavedItem && !forceRecalculateAll && <div className="absolute top-2 right-2 bg-slate-200 text-slate-500 text-[6px] font-black px-2 py-1 rounded-full uppercase tracking-widest">Rateio Protegido</div>}
                <div className="flex gap-3 pt-2">
                  <label className="w-12 h-12 bg-slate-50 border-2 border-dashed rounded-xl flex items-center justify-center cursor-pointer overflow-hidden relative shrink-0">
                    {p.image ? <img src={p.image} className="w-full h-full object-cover" alt="" /> : <><Camera size={16} className="text-slate-300"/><input type="file" className="hidden" onChange={e => handleImageUpload(p.id, e, true)}/></>}
                  </label>
                  <div className="flex-1 space-y-2">
                    <input type="text" placeholder="Nome do Produto" className="w-full text-xs font-bold p-1 border-b border-slate-100 outline-none focus:border-[#541217]" value={p.name} onChange={e => updateDraftItem(p.id, 'name', e.target.value)} />
                    <div className="flex items-center gap-2">
                       <input type="text" placeholder="Categoria" className="flex-1 text-[10px] font-bold p-1 border-b border-slate-100 outline-none text-[#541217] focus:border-[#541217]" value={p.category} onChange={e => updateDraftItem(p.id, 'category', e.target.value)} />
                       <label className="flex items-center gap-1 bg-yellow-50 px-2 py-1 rounded-lg border border-yellow-200 cursor-pointer">
                         <input type="checkbox" className="w-3 h-3 accent-yellow-500" checked={p.isNew} onChange={e => updateDraftItem(p.id, 'isNew', e.target.checked)} />
                         <span className="text-[7px] font-black uppercase text-yellow-700 italic">Novo</span>
                       </label>
                    </div>
                    <label className="flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-lg border border-blue-200 cursor-pointer mt-2 w-fit">
                      <input type="checkbox" className="w-3 h-3 accent-blue-500" checked={p.applyRateio !== false} onChange={e => { updateDraftItem(p.id, 'applyRateio', e.target.checked); setIsCalculated(false); }} />
                      <span className="text-[7px] font-black uppercase text-blue-700">Entra no Rateio?</span>
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300">R$</span><input type="text" placeholder="Custo" className="w-full pl-6 pr-2 py-1.5 bg-slate-50 rounded-lg text-xs font-bold" value={p.cost} onChange={e => updateDraftItem(p.id, 'cost', e.target.value.replace(/[^0-9.]/g,''))}/></div>
                  <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300">QTD</span><input type="text" placeholder="Qtd" className="w-full pl-8 pr-2 py-1.5 bg-slate-50 rounded-lg text-xs font-bold" value={p.quantity} onChange={e => updateDraftItem(p.id, 'quantity', e.target.value.replace(/[^0-9]/g,''))}/></div>
                </div>
                {parseFloat(p.cost) > 0 && (
                  <div className="p-3 bg-emerald-50 rounded-xl text-[10px] font-bold flex flex-col gap-1.5 border border-emerald-100 animate-in fade-in">
                    <div className="flex justify-between"><span>Margem Sugerida:</span><span className="text-slate-600">{p.multiplierText}</span></div>
                    {(isCalculated || p.isSavedItem || forceRecalculateAll || p.applyRateio === false) && (
                      <div className="flex justify-between"><span>Rateio de Custos:</span><span className="text-slate-600">{p.applyRateio !== false ? formatCurrency(p.fixedCostProportionPerUnit) : "R$ 0,00"}</span></div>
                    )}
                    <div className="flex justify-between border-t border-emerald-200 pt-1.5 mt-1 text-[#541217] font-black"><span>Venda Sugerida:</span><span>{formatCurrency(p.suggestedPrice)}</span></div>
                    {parseFloat(p.sellingPrice) > 0 && ( <div className="flex justify-between text-emerald-700 pt-1 font-black bg-white/50 px-2 py-1 rounded"><span>Lucro Líquido Previsto:</span><span>{formatCurrency(p.netProfit)}</span></div> )}
                  </div>
                )}
                <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-black text-[#541217]">Venda R$</span><input type="text" className="w-full pl-20 pr-2 py-2 border-2 border-[#541217]/20 rounded-xl text-xs font-black text-[#541217] outline-none" value={p.sellingPrice} onChange={e => updateDraftItem(p.id, 'sellingPrice', e.target.value.replace(/[^0-9.]/g,''))} placeholder={p.suggestedPrice > 0 ? p.suggestedPrice.toFixed(2) : "0.00"} /></div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setDraftProducts(prev => [...prev, { id: Date.now().toString(), name: '', cost: '', quantity: '1', category: '', sellingPrice: '', image: '', isNew: true, applyRateio: true, isSavedItem: false }])} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest">+ Produto</button>
            <button onClick={finalizeBatchRegistration} className="flex-1 py-3 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:grayscale">Salvar Viagem</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4">
            <button onClick={startNewTripBatch} className="w-full bg-[#541217] text-white py-5 rounded-2xl font-black shadow-xl flex items-center justify-center gap-3 active:scale-95 uppercase tracking-widest font-imports shadow-lg transition-all"><Plus size={24}/> Cadastrar Viagem</button>
          </div>
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <div className="p-5 border-b bg-slate-50 flex justify-between items-center"><h2 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Estoque por Viagem</h2></div>
            <div className="p-4 pb-0">
               <div className="relative">
                 <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                 <select className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-10 pr-4 text-xs font-bold text-slate-700 outline-none appearance-none" value={tripSearchTerm} onChange={e => setTripSearchTerm(e.target.value)}>
                    <option value="">TODAS AS VIAGENS</option>
                    {Object.keys(inventoryTrips).sort().map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
               </div>
            </div>
            <div className="p-4 space-y-8">
              {Object.keys(inventoryTrips).length === 0 ? <div className="p-10 text-center text-slate-300 italic text-xs uppercase tracking-widest">Estoque Vazio</div> : 
                Object.keys(inventoryTrips).filter(t => tripSearchTerm === '' || t === tripSearchTerm).sort().map(tripName => (
                  <div key={tripName} className="space-y-3">
                    <div className="flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <h3 className="text-[10px] font-black text-[#541217] uppercase tracking-widest pl-2">{tripName}</h3>
                      <button onClick={() => editExistingTrip(tripName)} className="bg-white border border-slate-200 text-slate-600 text-[8px] font-bold px-3 py-1.5 rounded-md uppercase flex items-center gap-1"><Edit size={10}/> Editar</button>
                    </div>
                    <div className="space-y-4">
                      {inventoryTrips[tripName].map(p => {
                        const isEsgotado = parseInt(p.quantity) <= 0;
                        return (
                          <div key={p.id} className={`border border-slate-100 rounded-xl p-3 shadow-sm transition-all bg-white ${p.isVisible === false ? 'opacity-60 ring-2 ring-red-400/30' : ''}`}>
                            <div className="flex gap-4 items-center relative">
                              <button onClick={(e) => toggleProductVisibility(e, p)} className="absolute -top-1 -left-1 z-20 p-1.5 bg-white/80 backdrop-blur rounded-full shadow-sm text-[#541217] hover:bg-white transition-all">
                                {p.isVisible !== false ? <Eye size={12}/> : <EyeOff size={12} className="text-red-500"/>}
                              </button>
                              <img src={p.image || 'https://via.placeholder.com/400?text=Bellagra'} className={`w-14 h-14 rounded-2xl object-cover bg-slate-50 shadow-inner ${isEsgotado ? 'grayscale opacity-60' : ''}`} alt=""/>
                              <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start"><h3 className="font-black text-slate-800 text-[10px] truncate uppercase tracking-tighter">{p.name}</h3><div className="flex gap-3">{sales.some(s => s.productId === p.id) && <button onClick={() => handleUndoLastAction(p.id)} className="text-orange-400 active:scale-90 transition-all"><Undo size={14}/></button>}<button onClick={() => startEditing(p)} className="text-[#541217]"><Pencil size={14}/></button><button onClick={() => handleDeleteProduct(p.id)} className="text-red-500"><Trash2 size={14}/></button></div></div>
                                <div className="text-[10px] font-black mt-1 text-slate-400 flex justify-between items-center uppercase tracking-tighter"><span>{p.quantity} un</span><span className="text-[#541217] font-black">{formatCurrency(p.finalPrice)}</span></div>
                              </div></div>
                            {editingProductId === p.id ? (
                              <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 animate-in fade-in">
                                <div className="flex gap-4">
                                  <label className="w-16 h-16 bg-slate-50 border-2 border-dashed rounded-2xl flex items-center justify-center cursor-pointer overflow-hidden relative shrink-0">
                                    {editFormData.image ? <img src={editFormData.image} className="w-full h-full object-cover" alt="" /> : <Camera size={20} className="text-slate-300" />}
                                    <input type="file" className="hidden" onChange={e => handleImageUpload(p.id, e)} />
                                  </label>
                                  <div className="flex-1 space-y-2">
                                    <input type="text" className="w-full text-xs font-bold p-1 border-b" value={editFormData.name} onChange={e => setEditFormData({...editFormData, name: e.target.value})} placeholder="Nome" />
                                    <input type="text" className="w-full text-[10px] font-bold p-1 border-b" value={editFormData.category} onChange={e => setEditFormData({...editFormData, category: e.target.value})} placeholder="Categoria" />
                                    <div className="flex items-center gap-2"><span className="text-[#541217] font-black text-xs">R$</span><input type="text" className="w-full text-xs font-black text-[#541217] p-1 border-b" value={editFormData.sellingPrice} onChange={e => setEditFormData({...editFormData, sellingPrice: e.target.value.replace(/[^0-9.]/g,'')})} /></div>
                                  </div>
                                </div>
                                <div className="flex gap-2"><button onClick={() => setEditingProductId(null)} className="flex-1 py-2 bg-slate-100 text-slate-400 rounded-xl text-[10px] font-bold uppercase">Cancelar</button><button onClick={() => saveEditing(p.id)} className="flex-1 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-bold uppercase">Salvar</button></div>
                              </div>
                            ) : (
                              <div className="mt-4 flex flex-col gap-2 pt-3 border-t border-slate-50">
                                <div className="flex justify-between items-center bg-slate-100 rounded-2xl p-1.5"><button onClick={() => updateActionQty(p.id, -1)} className="w-8 h-8 bg-white rounded-xl text-[#541217] font-bold shadow-sm">-</button><div className="flex items-center"><input type="text" value={getActionQty(p.id)} onChange={e => handleActionQtyChange(p.id, e.target.value)} className="w-8 text-center text-xs font-black bg-transparent border-none focus:ring-0 p-0" /><span className="text-[9px] font-bold text-slate-400 uppercase ml-1">UN</span></div><button onClick={() => updateActionQty(p.id, 1)} className="w-8 h-8 bg-white rounded-xl shadow-sm text-[#541217] font-bold">+</button></div>
                                <div className="grid grid-cols-2 gap-1.5"><button onClick={() => handleTransaction(p, 'add_stock')} className="bg-blue-50 text-blue-600 py-1.5 rounded-lg text-[9px] font-black uppercase active:bg-blue-100 transition-all">Adicionar</button><button onClick={() => handleTransaction(p, 'return')} className="bg-orange-50 text-orange-600 py-1.5 rounded-lg text-[9px] font-black uppercase active:bg-orange-100 transition-all">Devolver</button><button onClick={() => handleTransaction(p, 'removal')} disabled={isEsgotado} className="bg-red-50 text-red-600 py-1.5 rounded-lg text-[9px] font-black uppercase disabled:opacity-20 transition-all">Baixa</button><button onClick={() => handleTransaction(p, 'sale')} disabled={isEsgotado} className="bg-[#541217] text-white py-2.5 rounded-xl text-[9px] font-black uppercase shadow-lg disabled:opacity-20 transition-all">Venda</button></div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              }
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderDashboardView = () => (
    <div className="space-y-6 pb-24 animate-in fade-in font-sans">
      <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200 space-y-3 sticky top-0 z-30">
        <div className="flex gap-1 overflow-x-auto no-scrollbar">{ [ {id:'hoje', l:'Hoje'}, {id:'7dias', l:'7D'}, {id:'30dias', l:'30D'}, {id:'geral', l:'Geral'}, {id:'custom', l:'Agenda'} ].map(p => (<button key={p.id} onClick={() => setSelectedPeriod(p.id)} className={`flex-1 min-w-[65px] py-2 text-[9px] font-black rounded-xl uppercase transition-all ${selectedPeriod === p.id ? 'bg-[#541217] text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}>{p.l}</button>)) }</div>
        {selectedPeriod === 'custom' && (<div className="flex gap-2 items-center p-2 bg-slate-50 rounded-xl animate-in slide-in-from-top-1"><div className="flex-1"><label className="text-[7px] uppercase font-black text-slate-400 block mb-1">Início</label><input type="date" className="w-full text-[10px] font-bold p-1.5 bg-white rounded-lg border-none" value={dateRange.start} onChange={e => setDateRange(prev => ({...prev, start: e.target.value}))} /></div><div className="flex-1"><label className="text-[7px] uppercase font-black text-slate-400 block mb-1">Fim</label><input type="date" className="w-full text-[10px] font-bold p-1.5 bg-white rounded-lg border-none" value={dateRange.end} onChange={e => setDateRange(prev => ({...prev, end: e.target.value}))} /></div></div>)}
        <div className="flex gap-2 items-center p-2 bg-slate-50 rounded-xl mt-2 border border-slate-100">
          <Filter size={14} className="text-slate-400" />
          <select value={selectedTripReport} onChange={e => setSelectedTripReport(e.target.value)} className="w-full bg-transparent text-[10px] font-bold text-slate-600 uppercase outline-none cursor-pointer">
            {availableTripsForReport.map(t => <option key={t} value={t}>{t === 'Todas' ? 'Todas as Viagens' : t}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#541217] p-6 rounded-3xl text-white shadow-xl relative overflow-hidden"><div className="relative z-10"><p className="text-[9px] uppercase font-black text-white/60 mb-1">Saldo Real</p><p className="text-2xl font-black">{formatCurrency(analytics.balance)}</p></div><TrendingUp className="absolute -right-4 -bottom-4 text-white/5" size={100}/></div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between"><div><p className="text-[9px] uppercase font-black text-slate-400 mb-1">Receitas</p><p className="text-xl font-black text-emerald-600">+{formatCurrency(analytics.totalRev)}</p></div><div className="mt-4"><p className="text-[9px] uppercase font-black text-slate-400 mb-1">Custo Total</p><p className="text-lg font-bold text-red-500">-{formatCurrency(analytics.totalInv)}</p></div></div>
      </div>
      <div className="flex gap-2"><button onClick={exportToExcel} className="flex-1 bg-white border border-[#541217] text-[#541217] font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"><FileSpreadsheet size={16}/> Exportar CSV</button><button onClick={() => handleGenerateRealPDF('report', 'download')} className="flex-1 bg-white border border-slate-200 text-slate-700 font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"><Download size={16}/> Gerar PDF</button></div>
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden"><div className="p-5 border-b bg-slate-50 flex justify-between items-center font-bold uppercase text-[9px] tracking-widest text-slate-400"><span>Histórico de Vendas</span><BarChart3 size={16}/></div><div className="divide-y divide-slate-50">{analytics.groupedHistory.length === 0 ? <div className="p-8 text-center text-slate-300 italic text-xs tracking-widest">Sem dados</div> : analytics.groupedHistory.map((s, idx) => (<div key={idx} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-all"><div className="flex items-center gap-3"><span className="text-[10px] font-black w-10 text-slate-400">{s.dateStr.split('/')[0]}/{s.dateStr.split('/')[1]}</span><span className="text-xs font-bold text-slate-700 uppercase truncate max-w-[120px] tracking-tighter">{s.name}</span></div><div className="text-right"><p className="text-[11px] font-black text-emerald-600">+{formatCurrency(s.totalRevenue)}</p><p className="text-[8px] font-bold text-slate-400 uppercase">{s.qty} un</p></div></div>))}</div></div>
    </div>
  );

  // --- PREPARAÇÃO DE DADOS PARA O PDF EM PÁGINAS ---
  const availableProductsPdf = filteredAndSortedProducts.filter(p => parseInt(p.quantity) > 0 && p.isVisible !== false);
  const soldOutProductsPdf = filteredAndSortedProducts.filter(p => parseInt(p.quantity) <= 0 && p.isVisible !== false);
  const availableChunks = chunkArray(availableProductsPdf, 4);
  const soldOutChunks = chunkArray(soldOutProductsPdf, 4);

  return (
    <React.Fragment>
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Great+Vibes&family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap');
        .font-bellagra { font-family: 'Great Vibes', cursive; line-height: 1.1; }
        .font-imports { font-family: 'Cinzel', serif; }
        .font-luxury { font-family: 'Playfair Display', serif; }
        body { font-family: 'Inter', sans-serif; background: #f1f1f1; margin: 0; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        
        .pdf-page-container {
           width: 794px;
           height: 1123px; /* A4 em píxeis a 96 DPI */
           background-color: #541217;
           page-break-after: always;
           overflow: hidden;
           box-sizing: border-box;
           position: relative;
        }

        .pdf-page-container-white {
           width: 794px;
           height: 1123px; 
           background-color: #ffffff;
           page-break-after: always;
           overflow: hidden;
           box-sizing: border-box;
           position: relative;
           padding: 24px;
        }

        .pdf-luxury-border {
           border: 6px double rgba(212, 175, 55, 0.4);
           border-radius: 16px;
           margin: 24px;
           height: calc(1123px - 48px);
           padding: 24px;
           box-sizing: border-box;
           display: flex;
           flex-direction: column;
        }
      `}} />
      
      {/* TELA DE CARREGAMENTO DO PDF */}
      {isGeneratingPdf && (
        <div className="fixed inset-0 z-[9999] bg-[#541217] flex flex-col items-center justify-center text-white">
          <div className="animate-pulse text-center">
            <span className="font-bellagra text-[6rem] leading-none block pb-6">Bellagra</span>
            <p className="font-imports text-[10px] tracking-[0.4em] font-bold uppercase mt-8 block">Gerando Arquivo...</p>
          </div>
        </div>
      )}

      {/* APLICATIVO NORMAL */}
      <div className={`${isGeneratingPdf ? 'hidden' : 'block'} min-h-screen flex justify-center selection:bg-[#541217] selection:text-white`}>
        <div className={`w-full max-w-[430px] h-[100dvh] flex flex-col relative sm:shadow-2xl transition-all duration-700 ${userRole === 'none' || activeScreen === 'home' ? 'bg-[#541217]' : 'bg-[#f8f9fa]'}`}>
          {isInitializing ? (
            <div className="flex flex-col items-center justify-center h-full w-full bg-[#541217] relative">
              <div className="flex flex-col items-center justify-center animate-pulse">
                <span className="font-bellagra text-white text-[7.5rem] leading-tight drop-shadow-xl">Bellagra</span>
                <span className="font-imports text-white/60 text-[14px] tracking-[0.5em] mt-2 font-bold uppercase tracking-widest">Carregando...</span>
              </div>
            </div>
          ) : userRole === 'none' ? renderHomeView() : (
            <>
              {activeScreen === 'catalogo' && renderCatalogView()}
              <main ref={mainContentRef} className={`flex-1 overflow-y-auto ${activeScreen === 'home' || activeScreen === 'catalogo' ? 'p-0' : 'p-5'}`}>
                {activeScreen === 'home' && (
                  <div className="flex flex-col items-center justify-center h-full w-full relative animate-in fade-in duration-500">
                    <button onClick={handleLogout} className="absolute top-6 right-6 p-2 px-4 text-white/40 hover:text-white bg-white/5 rounded-full text-[9px] font-black uppercase border border-white/10 active:bg-white/20 transition-all">Sair</button>
                    <div className="flex flex-col items-center justify-center transform -translate-y-8 animate-pulse"><span className="font-bellagra text-white text-[7rem] leading-tight drop-shadow-xl">Bellagra</span><span className="font-imports text-white/60 text-[14px] tracking-[0.5em] mt-2 font-bold uppercase tracking-widest">System</span></div>
                  </div>
                )}
                {activeScreen === 'cadastrar' && renderRegistrationView()}
                {activeScreen === 'dashboard' && renderDashboardView()}
              </main>
              {userRole === 'admin' && (
                <nav className="bg-white border-t border-slate-100 px-4 pt-3 flex justify-between items-center pb-8 shadow-xl z-40 rounded-t-3xl">
                  <button onClick={() => changeTab('home')} className={`flex flex-col items-center p-2 w-1/4 transition-all ${activeScreen === 'home' ? 'text-[#541217] scale-110' : 'text-slate-300'}`}><Home size={22} /><span className="text-[8px] mt-1 font-black uppercase tracking-widest">Início</span></button>
                  <button onClick={() => changeTab('cadastrar')} className={`flex flex-col items-center p-2 w-1/4 transition-all ${activeScreen === 'cadastrar' ? 'text-[#541217] scale-110' : 'text-slate-300'}`}><Package size={22} /><span className="text-[8px] mt-1 font-black uppercase tracking-widest">Estoque</span></button>
                  <button onClick={() => changeTab('dashboard')} className={`flex flex-col items-center p-2 w-1/4 transition-all ${activeScreen === 'dashboard' ? 'text-[#541217] scale-110' : 'text-slate-300'}`}><BarChart3 size={22} /><span className="text-[8px] mt-1 font-black uppercase tracking-widest">Relatórios</span></button>
                  <button onClick={() => changeTab('catalogo')} className={`flex flex-col items-center p-2 w-1/4 transition-all ${activeScreen === 'catalogo' ? 'text-[#541217] scale-110' : 'text-slate-300'}`}><Store size={22} /><span className="text-[8px] mt-1 font-black uppercase tracking-widest">Vitrine</span></button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* ÁREA FANTASMA PARA PDF (Páginas exatas A4 renderizadas fora da tela) */}
      <div className={`fixed top-0 left-[-9999px] z-[-10]`}>
        
        {/* CATÁLOGO EM PDF */}
        <div id="print-layout-catalog-capture" className="font-sans">
          
          {/* Páginas de Produtos Disponíveis */}
          {availableChunks.map((chunk, pageIndex) => (
            <div key={`avail-page-${pageIndex}`} className="pdf-page-container">
              <div className="pdf-luxury-border">
                
                {/* Cabeçalho */}
                <div className="text-center pb-4 border-b border-white/20 mb-6 shrink-0">
                  <h1 className="font-bellagra text-white text-[6.5rem] leading-none mb-1 block">Bellagra</h1>
                  <h2 className="font-imports text-white/80 text-[10px] tracking-[0.5em] font-bold uppercase mt-2 block">Imports</h2>
                  {pageIndex === 0 && <div className="mt-4 bg-white text-[#541217] px-4 py-1.5 rounded-full inline-block text-[8px] font-black uppercase tracking-widest shadow-lg">Catálogo Exclusivo</div>}
                </div>
                
                {/* Grade de 4 Produtos (Com Fantasmas) */}
                <div className="flex flex-wrap justify-between gap-[20px] flex-1">
                  {chunk.map((p, idx) => {
                    if (p.isGhost) return <div key={idx} className="w-[330px] h-[370px] invisible"></div>;
                    return (
                      <div key={p.id} className="w-[330px] h-[370px] border border-white/40 rounded-2xl p-1 flex flex-col">
                        <div className="border border-white/20 rounded-xl p-2 h-full flex flex-col relative bg-white/5">
                          {p.isNew && <div className="absolute top-1 right-1 bg-yellow-400 text-[#541217] text-[10px] font-black px-3 py-1 rounded-full z-10">NEW</div>}
                          <div className="aspect-square mb-3 overflow-hidden rounded-lg relative border border-white/10 bg-white shrink-0">
                            <img src={p.image || 'https://via.placeholder.com/400'} className="w-full h-full object-cover" alt=""/>
                          </div>
                          <div className="text-center flex-1 flex flex-col justify-between">
                            <h3 className="font-luxury text-[16px] font-bold text-white line-clamp-2 leading-tight uppercase tracking-wide px-2">{p.name}</h3>
                            <div className="mt-2 pt-2 border-t border-white/20">
                              <p className="text-[18px] font-black text-white tracking-widest">{formatCurrency(p.finalPrice)}</p>
                              {parseInt(p.quantity) === 1 && (
                                <p className="text-[12px] text-[#d4af37] font-black uppercase mt-1 block tracking-widest">Última Unidade</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Rodapé */}
                <div className="text-center pt-4 border-t border-white/20 shrink-0">
                   <p className="font-bellagra text-white text-3xl mb-1 block">✦ Bellagra ✦</p>
                   <p className="text-[8px] text-white/60 uppercase tracking-[0.4em] font-bold block">Exclusividade • Sofisticação • Luxo</p>
                </div>
              </div>
            </div>
          ))}

          {/* Páginas de Produtos Esgotados */}
          {soldOutChunks.length > 0 && soldOutChunks.map((chunk, pageIndex) => (
            <div key={`sold-page-${pageIndex}`} className="pdf-page-container">
              <div className="pdf-luxury-border">
                <div className="text-center pb-4 border-b border-white/20 mb-6 shrink-0">
                  <h1 className="font-bellagra text-white/50 text-[6.5rem] leading-none mb-1 block">Bellagra</h1>
                  <h2 className="font-imports text-white/50 text-[10px] tracking-[0.5em] font-bold uppercase mt-2 block">Encomendas</h2>
                </div>
                
                <div className="flex flex-wrap justify-between gap-[20px] flex-1">
                  {chunk.map((p, idx) => {
                    if (p.isGhost) return <div key={idx} className="w-[330px] h-[370px] invisible"></div>;
                    return (
                      <div key={p.id} className="w-[330px] h-[370px] border border-white/20 rounded-2xl p-1 flex flex-col grayscale opacity-70">
                        <div className="border border-white/10 rounded-xl p-2 h-full flex flex-col relative bg-black/10">
                          <div className="aspect-square mb-3 overflow-hidden rounded-lg relative border border-white/10 bg-white shrink-0">
                            <img src={p.image || 'https://via.placeholder.com/400'} className="w-full h-full object-cover" alt=""/>
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/95 text-[#541217] py-2 px-4 font-imports text-[12px] w-[80%] text-center font-bold tracking-widest">ESGOTADO</div>
                          </div>
                          <div className="text-center flex-1 flex flex-col justify-between">
                            <div>
                               <span className="text-[8px] font-black uppercase text-white/40 tracking-[0.15em] mb-1 block line-clamp-1">{p.category}</span>
                               <h3 className="font-luxury text-[16px] font-bold text-white/80 line-clamp-2 leading-tight uppercase tracking-wide px-2">{p.name}</h3>
                            </div>
                            <div className="mt-2 pt-2 border-t border-white/10">
                              <p className="text-[18px] font-black text-white/80 tracking-widest">{formatCurrency(p.finalPrice)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-center pt-4 border-t border-white/20 shrink-0">
                   <p className="font-bellagra text-white/50 text-3xl mb-1 block">✦ Bellagra ✦</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* RELATÓRIO EM PDF */}
        <div id="print-layout-report-capture" className="font-sans">
           <div className="pdf-page-container-white">
              <div className="border-[6px] border-double border-slate-200 rounded-xl p-8 h-full flex flex-col">
                <div className="text-center py-6 border-b-2 border-[#541217] mb-8 shrink-0">
                  <h1 className="font-bellagra text-[#541217] text-[6.5rem] leading-none mb-1 block">Bellagra</h1>
                  <h2 className="font-imports text-slate-500 text-[10px] tracking-[0.3em] font-bold uppercase mt-4 block">Relatório Financeiro {selectedTripReport !== 'Todas' && `- ${selectedTripReport}`}</h2>
                </div>
                <div className="flex justify-between gap-6 mb-8 shrink-0">
                  <div className="p-4 border-2 border-slate-100 rounded-2xl text-center flex-1"><p className="text-[10px] font-black text-slate-400 mb-2 uppercase">FATURAMENTO</p><p className="text-xl font-black text-emerald-600">{formatCurrency(analytics.totalRev)}</p></div>
                  <div className="p-4 border-2 border-slate-100 rounded-2xl text-center flex-1"><p className="text-[10px] font-black text-slate-400 mb-2 uppercase">INVESTIMENTO</p><p className="text-xl font-black text-red-500">{formatCurrency(analytics.totalInv)}</p></div>
                  <div className="p-4 border-2 border-slate-200 bg-slate-50 rounded-2xl text-center shadow-inner flex-1"><p className="text-[10px] font-black text-slate-400 mb-2 uppercase">Saldo Líquido</p><p className="text-xl font-black text-[#541217]">{formatCurrency(analytics.balance)}</p></div>
                </div>
                <div className="flex-1 overflow-hidden">
                  <table className="w-full text-left text-[12px] border-collapse font-sans">
                    <thead><tr className="border-b-4 border-slate-100 uppercase font-black text-slate-400"><th className="py-3 px-2">Data</th><th className="px-2">Descrição</th><th className="px-2">Qtd</th><th className="text-right px-2">Líquido</th></tr></thead>
                    <tbody>{analytics.groupedHistory.map((s, idx) => (
                      <tr key={idx} className="border-b border-slate-50">
                        <td className="py-3 px-2 text-slate-500">{s.dateStr}</td>
                        <td className="font-bold uppercase text-slate-700 px-2">{s.name}</td>
                        <td className="font-bold px-2 text-slate-500">{s.qty}</td>
                        <td className="text-right font-black text-[#541217] px-2">{formatCurrency(s.totalRevenue)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
           </div>
        </div>

      </div>

    </React.Fragment>
  );
}
