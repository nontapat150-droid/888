import React, { useState, useEffect, useMemo } from 'react';
// Import Firebase modules
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
// Import Icons
import { 
  Bus, UserPlus, Trash2, Edit2, CheckCircle2, XCircle, 
  Copy, CalendarDays, Search, History, X, Phone, 
  AlertTriangle, Save, Baby, Trophy, Loader2
} from 'lucide-react';

// ============================================================================
// ⚙️ ส่วนตั้งค่า Firebase (วางค่า Config ของคุณตรงนี้)
// ============================================================================
const YOUR_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBNYHXUuCLEosYjTMdUpRhmMHSkVCKV4Zc",
  authDomain: "school-bus-app-c0332.firebaseapp.com",
  databaseURL: "https://school-bus-app-c0332-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "school-bus-app-c0332",
  storageBucket: "school-bus-app-c0332.firebasestorage.app",
  messagingSenderId: "189401595535",
  appId: "1:189401595535:web:3c2ecfa322212945e37afa",
  measurementId: "G-4Z629EBCX7"
};
// ============================================================================

export default function App() {
  // --- State สำหรับเก็บสถานะระบบ ---
  const [systemStatus, setSystemStatus] = useState('initializing'); // initializing, ready, error, no-config
  const [errorMessage, setErrorMessage] = useState('');
  const [firebaseInstances, setFirebaseInstances] = useState({ auth: null, db: null });

  // --- State ข้อมูลแอป ---
  const [user, setUser] = useState(null);
  const [students, setStudents] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // UI State
  const [view, setView] = useState('dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', nickname: '', zone: '', parentContact: '' });
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // --- 1. เริ่มต้นระบบ (Initialize Firebase) ---
  useEffect(() => {
    try {
      // ตรวจสอบว่าใส่ Config หรือยัง
      if (!YOUR_FIREBASE_CONFIG.apiKey || YOUR_FIREBASE_CONFIG.apiKey.includes("AIzaSyD...")) {
        setSystemStatus('no-config');
        return;
      }

      // เริ่มต้น Firebase
      const app = initializeApp(YOUR_FIREBASE_CONFIG);
      const auth = getAuth(app);
      const db = getFirestore(app);

      setFirebaseInstances({ auth, db });
      setSystemStatus('ready');

    } catch (error) {
      console.error("Firebase Init Error:", error);
      setErrorMessage(error.message);
      setSystemStatus('error');
    }
  }, []);

  // --- 2. Authentication (Login) ---
  useEffect(() => {
    if (systemStatus !== 'ready' || !firebaseInstances.auth) return;

    const unsubscribe = onAuthStateChanged(firebaseInstances.auth, (u) => {
      if (u) {
        setUser(u);
      } else {
        signInAnonymously(firebaseInstances.auth).catch((err) => {
          console.error("Login Failed:", err);
          showToast("เข้าสู่ระบบไม่สำเร็จ: " + err.message, "error");
        });
      }
    });
    return () => unsubscribe();
  }, [systemStatus, firebaseInstances.auth]);

  // --- 3. ดึงข้อมูล (Fetch Data) ---
  useEffect(() => {
    if (!user || !firebaseInstances.db) return;

    try {
      const collectionRef = collection(firebaseInstances.db, 'students');
      const unsubscribe = onSnapshot(collectionRef, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // เรียงลำดับ: โซน -> ชื่อ
        data.sort((a, b) => {
          if (a.zone === b.zone) return a.name.localeCompare(b.name);
          return a.zone.localeCompare(b.zone);
        });
        setStudents(data);
        setLoadingData(false);
      }, (err) => {
        console.error("Firestore Error:", err);
        // ไม่แสดง Error หน้าจอเพื่อให้ User ยังใช้งานส่วนอื่นได้ แต่ Log ไว้
      });
      return () => unsubscribe();
    } catch (err) {
      console.error("Data Fetch Error:", err);
    }
  }, [user, firebaseInstances.db]);

  // --- Helper Functions ---
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const getMonthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const formatThaiMonth = (date) => date.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const formatShortMonth = (date) => date.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
  const getRandomAvatar = (id) => {
    const avatars = ['👦', '👧', '🧒', '🧑‍🦱', '👧🏻', '👦🏾'];
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
    return avatars[Math.abs(hash) % avatars.length];
  };

  // --- Action Handlers ---
  const handleSave = async () => {
    if (!formData.name.trim() || !formData.zone.trim()) {
      showToast('กรุณากรอกชื่อและโซน', 'error');
      return;
    }
    if (!firebaseInstances.db) return;

    try {
      const docId = editingId || crypto.randomUUID();
      const docRef = doc(firebaseInstances.db, 'students', docId);
      
      const payload = {
        name: formData.name.trim(),
        nickname: formData.nickname.trim(),
        zone: formData.zone.trim(),
        parentContact: formData.parentContact.trim(),
        updatedAt: serverTimestamp()
      };

      if (!editingId) {
        payload.createdAt = serverTimestamp();
        payload.payments = {};
      } else {
        const existing = students.find(s => s.id === editingId);
        payload.payments = existing?.payments || {};
      }

      await setDoc(docRef, payload, { merge: true });
      showToast(editingId ? 'แก้ไขเรียบร้อย ✨' : 'เพิ่มรายชื่อแล้ว 🎉');
      setShowModal(false);
    } catch (error) { 
      showToast('บันทึกไม่สำเร็จ: ' + error.message, 'error'); 
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบรายชื่อ? 🗑️')) return;
    if (!firebaseInstances.db) return;
    try {
      await deleteDoc(doc(firebaseInstances.db, 'students', id));
      showToast('ลบเรียบร้อย 👋');
      setShowModal(false);
    } catch (error) { showToast('ลบไม่สำเร็จ', 'error'); }
  };

  const togglePayment = async (student, monthKey) => {
    if (!firebaseInstances.db) return;
    try {
      const isPaid = student.payments?.[monthKey] || false;
      await setDoc(doc(firebaseInstances.db, 'students', student.id), {
        payments: { [monthKey]: !isPaid }
      }, { merge: true });
    } catch (error) { showToast('อัปเดตไม่สำเร็จ', 'error'); }
  };

  const copySummary = () => {
    const monthKey = getMonthKey(currentDate);
    const grouped = students.reduce((acc, s) => {
      const z = s.zone || 'ไม่ระบุ';
      if (!acc[z]) acc[z] = [];
      acc[z].push(s);
      return acc;
    }, {});

    let text = `🚌 *สรุปยอดรถรับส่ง ${formatThaiMonth(currentDate)}* 🚌\n\n`;
    let paid = 0, unpaid = 0;

    Object.keys(grouped).sort().forEach(zone => {
      text += `📍 *โซน: ${zone}*\n`;
      grouped[zone].forEach(s => {
        const isPaid = s.payments?.[monthKey];
        text += `${isPaid ? '✅' : '❌'} ${s.name} ${s.nickname ? '('+s.nickname+')' : ''}\n`;
        isPaid ? paid++ : unpaid++;
      });
      text += `\n`;
    });
    text += `💰 จ่ายแล้ว: ${paid} คน\n⚠️ ยังไม่จ่าย: ${unpaid} คน\nรวม: ${students.length} คน`;

    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast('คัดลอกแล้ว พร้อมส่งแชท! 📋'); }
    catch (e) { showToast('คัดลอกไม่สำเร็จ', 'error'); }
    document.body.removeChild(ta);
  };

  // --- Render Logic ---
  
  // 1. แสดงหน้า Error ถ้า Config ผิด หรือ Code พัง
  if (systemStatus === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 p-6 text-center">
        <AlertTriangle size={48} className="text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-red-800 mb-2">เกิดข้อผิดพลาด (System Error)</h2>
        <p className="text-red-600 bg-red-100 p-4 rounded-lg font-mono text-sm break-all max-w-md">
          {errorMessage || "Unknown Error"}
        </p>
        <p className="mt-4 text-sm text-gray-500">กรุณาตรวจสอบค่า Config ในไฟล์ App.jsx อีกครั้ง</p>
      </div>
    );
  }

  // 2. แสดงหน้าเตือนให้ใส่ Config
  if (systemStatus === 'no-config') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-amber-50 p-6 text-center font-sans">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full border-4 border-amber-200">
          <div className="bg-amber-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle size={40} className="text-amber-600" />
          </div>
          <h2 className="text-2xl font-bold mb-2 text-slate-800">ยังไม่ได้เชื่อมต่อระบบ</h2>
          <p className="text-slate-500 mb-6 text-sm">
            กรุณานำค่า <strong>firebaseConfig</strong> มาใส่ในไฟล์ <code>src/App.jsx</code> บรรทัดที่ 16-23
          </p>
          <div className="text-xs bg-slate-100 p-3 rounded text-left font-mono text-slate-500 break-all">
            const YOUR_FIREBASE_CONFIG = &#123;<br/>
            &nbsp;&nbsp;apiKey: "...",<br/>
            &nbsp;&nbsp;projectId: "..."<br/>
            &#125;;
          </div>
        </div>
      </div>
    );
  }

  // 3. กำลังโหลดระบบ
  if (systemStatus === 'initializing' || (loadingData && systemStatus === 'ready')) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-amber-50">
        <div className="text-5xl animate-bounce mb-4">🚌</div>
        <p className="text-amber-800 font-bold animate-pulse flex items-center gap-2">
          <Loader2 className="animate-spin" /> กำลังโหลดข้อมูล...
        </p>
      </div>
    );
  }

  // --- Main App Render (เหมือนเดิม) ---
  const currentMonthKey = getMonthKey(currentDate);
  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.nickname?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.zone.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const groupedStudents = filteredStudents.reduce((groups, s) => {
    const z = s.zone || 'อื่นๆ';
    if (!groups[z]) groups[z] = [];
    groups[z].push(s);
    return groups;
  }, {});

  const totalDue = filteredStudents.length;
  const totalPaid = filteredStudents.filter(s => s.payments?.[currentMonthKey]).length;
  const percentPaid = totalDue === 0 ? 0 : Math.round((totalPaid / totalDue) * 100);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-28">
      {/* Header */}
      <header className="bg-gradient-to-r from-amber-400 to-orange-400 pt-6 pb-12 px-4 shadow-lg rounded-b-[2.5rem] relative z-10">
        <div className="max-w-2xl mx-auto flex justify-between items-center text-white">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 backdrop-blur-md p-2.5 rounded-2xl shadow-inner border border-white/30">
              <Bus size={28} className="text-white drop-shadow-sm" />
            </div>
            <div>
              <h1 className="font-bold text-xl leading-none drop-shadow-sm">รถรับส่งนักเรียน</h1>
              <p className="text-amber-100 text-xs mt-1 font-medium opacity-90">School Bus Manager 🚍</p>
            </div>
          </div>
          <button onClick={() => setView(view === 'dashboard' ? 'history' : 'dashboard')} className={`p-2.5 rounded-full transition-all duration-300 shadow-lg border-2 border-transparent ${view === 'history' ? 'bg-white text-orange-500 scale-110 rotate-12' : 'bg-white/20 text-white hover:bg-white/30'}`}>
            {view === 'dashboard' ? <History size={22} /> : <CalendarDays size={22} />}
          </button>
        </div>
        <div className="absolute -bottom-8 left-4 right-4 max-w-sm mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-1.5 flex justify-between items-center border border-slate-100">
            <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() - 1)))} className="p-3 hover:bg-slate-50 rounded-xl text-slate-400 hover:text-orange-500 transition">◀</button>
            <div className="text-center"><h2 className="font-bold text-lg text-slate-800">{formatThaiMonth(currentDate)}</h2></div>
            <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + 1)))} className="p-3 hover:bg-slate-50 rounded-xl text-slate-400 hover:text-orange-500 transition">▶</button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-12 space-y-6">
        {view === 'dashboard' && (
          <>
            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5"><Trophy size={100} /></div>
              <div className="flex justify-between items-end mb-2">
                <div>
                  <div className="text-slate-400 text-xs font-bold uppercase tracking-wider">ยอดประจำเดือน</div>
                  <div className="text-3xl font-extrabold text-slate-800 mt-1">{totalPaid} <span className="text-base text-slate-400 font-medium">/ {totalDue} คน</span></div>
                </div>
                <div className="text-right"><div className="text-orange-500 font-bold text-2xl">{percentPaid}%</div></div>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden"><div className="bg-gradient-to-r from-orange-400 to-amber-400 h-3 rounded-full transition-all duration-1000 ease-out" style={{ width: `${percentPaid}%` }}></div></div>
            </div>

            <div className="flex gap-3">
              <div className="relative flex-1 group">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none"><Search className="text-slate-300 group-focus-within:text-orange-400 transition-colors" size={18} /></div>
                <input type="text" placeholder="ค้นหาชื่อ, โซน..." className="w-full pl-10 pr-4 py-3.5 bg-white rounded-2xl border-2 border-transparent focus:border-orange-200 focus:ring-0 shadow-sm focus:shadow-md transition-all text-sm outline-none" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <button onClick={() => { setEditingId(null); setFormData({name:'',nickname:'',zone:'',parentContact:''}); setShowModal(true); }} className="bg-slate-900 text-white px-5 rounded-2xl flex items-center gap-2 shadow-lg hover:bg-slate-800 transition-transform active:scale-95">
                <UserPlus size={20} /> <span className="hidden sm:inline font-bold">เพิ่ม</span>
              </button>
            </div>

            <div className="space-y-6">
              {Object.keys(groupedStudents).sort().map(zone => (
                <div key={zone} className="animate-in slide-in-from-bottom-4 duration-500">
                  <div className="flex items-center gap-2 mb-3 px-2"><span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-lg text-xs font-bold shadow-sm uppercase tracking-wide">📍 โซน {zone}</span><div className="h-px bg-slate-200 flex-1"></div></div>
                  <div className="grid gap-3">
                    {groupedStudents[zone].map(student => {
                      const isPaid = student.payments?.[currentMonthKey];
                      return (
                        <div key={student.id} className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-200 flex items-center justify-between group">
                          <div className="flex items-center gap-3 flex-1 cursor-pointer" onClick={() => { setEditingId(student.id); setFormData(student); setShowModal(true); }}>
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl bg-slate-50 border-2 ${isPaid ? 'border-green-100' : 'border-slate-100'}`}>{getRandomAvatar(student.id)}</div>
                            <div><div className="font-bold text-slate-800 text-[15px]">{student.name}</div>{student.nickname && <div className="text-xs text-slate-400 font-medium">น้อง{student.nickname}</div>}</div>
                          </div>
                          <button onClick={() => togglePayment(student, currentMonthKey)} className={`h-10 px-4 rounded-xl font-bold text-sm flex items-center gap-1.5 transition-all duration-200 active:scale-90 ${isPaid ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600'}`}>
                            {isPaid ? <><CheckCircle2 size={18} /> จ่ายแล้ว</> : <div className="w-4 h-4 rounded-full border-2 border-slate-300"></div>}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {filteredStudents.length === 0 && <div className="text-center py-16 opacity-50"><div className="text-6xl mb-4">🚐💨</div><p className="text-slate-400">ไม่พบรายชื่อนักเรียน</p></div>}
            </div>
            
            <div className="fixed bottom-6 left-0 right-0 flex justify-center pointer-events-none z-20">
              {filteredStudents.length > 0 && <button onClick={copySummary} className="pointer-events-auto bg-blue-600 hover:bg-blue-700 text-white px-6 py-3.5 rounded-full shadow-xl shadow-blue-500/30 flex items-center gap-2 font-bold text-sm transition-transform active:scale-95 hover:-translate-y-1"><Copy size={18} /> สรุปยอดส่งแชท 💬</button>}
            </div>
          </>
        )}

        {view === 'history' && (
          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden animate-in fade-in">
            <div className="bg-slate-50 px-5 py-4 border-b border-slate-100"><h3 className="font-bold text-slate-700 flex items-center gap-2"><History size={18} className="text-orange-500"/> ประวัติการชำระเงิน</h3></div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 text-xs">
                    <th className="p-4 font-semibold whitespace-nowrap sticky left-0 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">รายชื่อ</th>
                    {[0,1,2,3,4,5].map(i => { const d = new Date(currentDate); d.setMonth(d.getMonth() - i); return <th key={i} className="p-3 text-center min-w-[60px] font-medium">{formatShortMonth(d)}</th> })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredStudents.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-medium text-slate-700 sticky left-0 bg-white border-r border-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">{s.name}<div className="text-[10px] text-slate-400 font-normal">{s.zone}</div></td>
                      {[0,1,2,3,4,5].map(i => { const d = new Date(currentDate); d.setMonth(d.getMonth() - i); const isPaid = s.payments?.[getMonthKey(d)]; return ( <td key={i} className="p-3 text-center">{isPaid ? <div className="w-7 h-7 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto shadow-sm"><CheckCircle2 size={16}/></div> : <div className="w-2 h-2 bg-slate-200 rounded-full mx-auto"></div>}</td> ) })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="bg-gradient-to-r from-amber-400 to-orange-400 p-6 flex justify-between items-center text-white"><h3 className="font-bold text-xl flex items-center gap-2">{editingId ? <Edit2 size={20}/> : <Baby size={22}/>} {editingId ? 'แก้ไขข้อมูล' : 'เพิ่มน้องคนใหม่'}</h3><button onClick={() => setShowModal(false)} className="bg-white/20 p-1.5 rounded-full hover:bg-white/30 transition"><X size={18}/></button></div>
            <div className="p-6 space-y-4">
              <div><label className="text-xs font-bold text-slate-400 uppercase ml-1">ชื่อ-นามสกุล <span className="text-red-400">*</span></label><input value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} className="w-full mt-1 px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-orange-200 outline-none text-slate-800 font-medium placeholder:text-slate-300 transition-all" placeholder="ด.ช. รักเรียน"/></div>
              <div className="flex gap-3"><div className="flex-1"><label className="text-xs font-bold text-slate-400 uppercase ml-1">ชื่อเล่น</label><input value={formData.nickname} onChange={e=>setFormData({...formData, nickname:e.target.value})} className="w-full mt-1 px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-orange-200 outline-none" placeholder="น้องเอ"/></div><div className="flex-1"><label className="text-xs font-bold text-slate-400 uppercase ml-1">โซน <span className="text-red-400">*</span></label><input value={formData.zone} onChange={e=>setFormData({...formData, zone:e.target.value})} className="w-full mt-1 px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-orange-200 outline-none" placeholder="ตลาด"/></div></div>
              <div><label className="text-xs font-bold text-slate-400 uppercase ml-1">เบอร์ผู้ปกครอง</label><div className="relative"><Phone className="absolute left-3 top-3.5 text-slate-400" size={16}/><input type="tel" value={formData.parentContact} onChange={e=>setFormData({...formData, parentContact:e.target.value})} className="w-full mt-1 pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-orange-200 outline-none" placeholder="08X-XXX-XXXX"/></div></div>
              <div className="pt-4 flex gap-3">{editingId && <button onClick={()=>handleDelete(editingId)} className="p-3.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-100 transition"><Trash2 size={20}/></button>}<button onClick={handleSave} className="flex-1 bg-slate-900 text-white font-bold py-3.5 rounded-xl hover:bg-slate-800 shadow-lg shadow-slate-300/50 transition transform active:scale-95 flex items-center justify-center gap-2"><Save size={18}/> บันทึกข้อมูล</button></div>
            </div>
          </div>
        </div>
      )}

      {toast.show && <div className={`fixed bottom-24 left-1/2 -translate-x-1/2 px-5 py-3 rounded-2xl text-white text-sm font-bold shadow-2xl z-50 flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300 ${toast.type==='error'?'bg-rose-500':'bg-slate-800'}`}>{toast.type==='error'?<XCircle size={20}/>:<CheckCircle2 size={20} className="text-green-400"/>} {toast.message}</div>}
    </div>
  );
}