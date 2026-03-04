import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { X, LayoutDashboard, FileText, Users, CheckCircle, Clock, AlertCircle, Download, ExternalLink, Search, Filter, Bell, RefreshCw, PenTool } from 'lucide-react';
import { Button } from './Shared';

interface AdminDashboardProps {
  onClose: () => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onClose }) => {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<'submissions' | 'users'>('submissions');
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [statsModalType, setStatsModalType] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      fetchSubmissions();
      fetchUsers();
    }
  }, [token]);

  const fetchSubmissions = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/admin/submissions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setSubmissions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/admin/submissions/${id}/status`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        setSubmissions(submissions.map(s => s.id === id ? { ...s, status } : s));
        if (selectedSubmission?.id === id) {
          setSelectedSubmission({ ...selectedSubmission, status });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const sendContract = async (userId: string, submissionId: string) => {
    try {
      const res = await fetch('/api/admin/send-reminder', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ 
          user_id: userId,
          submission_id: submissionId
        })
      });
      if (res.ok) {
        alert('تم إرسال طلب توقيع العقد بنجاح');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredSubmissions = submissions.filter(s => {
    const name = (s.user_name || '').toLowerCase();
    const email = (s.user_email || '').toLowerCase();
    const id = (s.id || '').toLowerCase();
    const requestId = (s.data?.requestId || '').toLowerCase();
    const search = searchTerm.toLowerCase();

    const matchesSearch = 
      name.includes(search) || 
      email.includes(search) ||
      id.includes(search) ||
      requestId.includes(search);
    
    const matchesType = filterType === 'all' || s.type === filterType;
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    
    return matchesSearch && matchesType && matchesStatus;
  });

  const filteredUsers = users.filter(u => {
    return u.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
           u.email?.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50 border-green-100';
      case 'rejected': return 'text-red-600 bg-red-50 border-red-100';
      case 'processing': return 'text-blue-600 bg-blue-50 border-blue-100';
      case 'executing': return 'text-purple-600 bg-purple-50 border-purple-100';
      default: return 'text-amber-600 bg-amber-50 border-amber-100';
    }
  };

  const getModalTitle = () => {
    switch(statsModalType) {
      case 'users': return 'قائمة العملاء المسجلين';
      case 'all_submissions': return 'كافة الطلبات المقدمة';
      case 'pending': return 'الطلبات الجديدة';
      case 'completed': return 'الطلبات المكتملة';
      case 'processing': return 'الطلبات تحت المعالجة';
      case 'executing': return 'الطلبات قيد التنفيذ';
      default: return '';
    }
  };

  const getModalIcon = () => {
    switch(statsModalType) {
      case 'users': return <Users className="text-gold" />;
      case 'all_submissions': return <FileText className="text-gold" />;
      case 'pending': return <Clock className="text-amber-500" />;
      case 'completed': return <CheckCircle className="text-green-500" />;
      case 'processing': return <AlertCircle className="text-blue-500" />;
      default: return null;
    }
  };

  const getModalItems = () => {
    if (statsModalType === 'users') return users;
    if (statsModalType === 'all_submissions') return submissions;
    return submissions.filter(s => s.status === statsModalType);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-gray-50 dark:bg-[#06010a] flex flex-col animate-in fade-in duration-300">
      {/* Header */}
      <header className="bg-white dark:bg-[#12031a] border-b border-gold/10 p-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-brand text-gold flex items-center justify-center shadow-lg">
            <LayoutDashboard size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-brand dark:text-white">لوحة تحكم الإدارة</h1>
            <p className="text-xs text-muted">إدارة طلبات العملاء والمستندات</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => { fetchSubmissions(); fetchUsers(); }}
            className="w-10 h-10 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 flex items-center justify-center transition-colors text-muted"
            title="تحديث البيانات"
          >
            <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
          </button>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 flex items-center justify-center transition-colors">
            <X size={24} />
          </button>
        </div>
      </header>

      {/* Stats List Modal */}
      {statsModalType && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setStatsModalType(null)} />
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#12031a] rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-300 max-h-[80vh]">
            <div className="p-5 border-b border-gold/10 flex items-center justify-between bg-brand text-white">
              <div className="flex items-center gap-3">
                {getModalIcon()}
                <h2 className="text-md font-bold">{getModalTitle()}</h2>
              </div>
              <button onClick={() => setStatsModalType(null)} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar" dir="rtl">
              {getModalItems().length > 0 ? (
                <div className="space-y-3">
                  {getModalItems().map((item: any) => (
                    <div 
                      key={item.id} 
                      onClick={() => {
                        if (statsModalType === 'users') {
                          // Find latest submission for this user
                          const userSub = submissions.find(s => s.user_id === item.id);
                          if (userSub) {
                            setSelectedSubmission(userSub);
                            setStatsModalType(null);
                          } else {
                            alert('هذا العميل ليس لديه طلبات حالياً');
                          }
                        } else {
                          setSelectedSubmission(item);
                          setStatsModalType(null);
                        }
                      }}
                      className="p-4 rounded-2xl border border-gold/5 bg-gray-50 dark:bg-white/5 hover:border-gold/30 hover:bg-gold/5 transition-all cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-brand text-gold flex items-center justify-center font-bold">
                          {(item.name || item.user_name || '؟')[0]}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-brand dark:text-white group-hover:text-gold transition-colors">
                            {item.name || item.user_name || 'زائر'}
                          </div>
                          <div className="text-[10px] text-muted">{item.email || item.user_email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {statsModalType !== 'users' && (
                          <span className={`text-[10px] font-bold px-3 py-1 rounded-full border ${getStatusColor(item.status)}`}>
                            {item.status === 'pending' ? 'جديد' : 
                             item.status === 'completed' ? 'مكتمل' : 
                             item.status === 'processing' ? 'تحت الإجراء' : 
                             item.status === 'executing' ? 'قيد التنفيذ' : 'مرفوض'}
                          </span>
                        )}
                        <ExternalLink size={16} className="text-gold opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-muted">
                  <p>لا توجد بيانات لعرضها حالياً</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedSubmission(null)} />
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#12031a] rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-300">
            <div className="p-6 border-b border-gold/10 flex items-center justify-between bg-brand text-white">
              <div className="flex items-center gap-3">
                <FileText className="text-gold" />
                <div>
                  <h2 className="text-lg font-bold">تفاصيل الطلب: {selectedSubmission.data?.requestId || selectedSubmission.id}</h2>
                  <p className="text-xs text-gold/80">{selectedSubmission.type === 'waive_request' ? 'طلب إعفاء من الالتزامات' : 'طلب استشارة مالية'}</p>
                </div>
              </div>
              <button onClick={() => setSelectedSubmission(null)} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar text-right" dir="rtl">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* User Info */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">بيانات العميل</h3>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-muted block mb-1">الاسم الكامل</span>
                      <span className="font-bold text-brand dark:text-white">
                        {selectedSubmission.data?.firstName ? `${selectedSubmission.data.firstName} ${selectedSubmission.data.middleName} ${selectedSubmission.data.lastName}` : selectedSubmission.user_name}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">البريد الإلكتروني</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.user_email}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">رقم الجوال</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.mobile || ''}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">رقم الهوية</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.nationalId || ''}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">العمر</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.age || ''}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">الحالة الوظيفية</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.jobStatus || ''}</span>
                    </div>
                  </div>
                </div>

                {/* Request Info */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">تفاصيل الطلب</h3>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-muted block mb-1">المنطقة / المدينة</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.region} - {selectedSubmission.data?.city}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">الجهة المالية</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.bank}</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">إجمالي الالتزامات</span>
                      <span className="font-bold text-brand dark:text-white">{selectedSubmission.data?.totalAmount?.toLocaleString()} ر.س</span>
                    </div>
                    <div>
                      <span className="text-muted block mb-1">تاريخ التقديم</span>
                      <span className="font-bold text-brand dark:text-white">{new Date(selectedSubmission.timestamp).toLocaleString('ar-SA')}</span>
                    </div>
                  </div>
                </div>

                {/* Products */}
                {selectedSubmission.data?.products && (
                  <div className="md:col-span-2 space-y-4">
                    <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">المنتجات والالتزامات</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {selectedSubmission.data.products.map((p: any, i: number) => (
                        <div key={i} className="bg-gray-50 dark:bg-white/5 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                          <div className="text-[10px] text-muted mb-1">{p.type}</div>
                          <div className="text-sm font-bold text-brand dark:text-white">{parseFloat(p.amount).toLocaleString()} ر.س</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Summary */}
                {selectedSubmission.data?.summary && (
                  <div className="md:col-span-2 space-y-2">
                    <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">ملخص الحالة</h3>
                    <p className="text-xs text-brand dark:text-gray-300 leading-relaxed bg-gray-50 dark:bg-white/5 p-4 rounded-2xl border border-gray-100 dark:border-white/10">
                      {selectedSubmission.data.summary}
                    </p>
                  </div>
                )}

                {/* Attachments */}
                {selectedSubmission.data?.attachments && selectedSubmission.data.attachments.length > 0 && (
                  <div className="md:col-span-2 space-y-4">
                    <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">المرفقات</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedSubmission.data.attachments.map((att: any, i: number) => (
                        <div key={i} className="flex items-center justify-between bg-gray-50 dark:bg-white/5 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-gold/10 text-gold flex items-center justify-center">
                              <Download size={14} />
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-brand dark:text-white">{att.type}</div>
                              <div className="text-[9px] text-muted">{att.fileName}</div>
                            </div>
                          </div>
                          <a 
                            href={att.content} 
                            download={att.fileName}
                            className="text-[10px] text-gold font-bold hover:underline"
                          >
                            تحميل
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Signature */}
                {selectedSubmission.data?.signature && (
                  <div className="md:col-span-2 space-y-2">
                    <h3 className="text-sm font-bold text-gold border-b border-gold/10 pb-2">التوقيع الإلكتروني</h3>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 flex justify-center">
                      <img src={selectedSubmission.data.signature} alt="Signature" className="max-h-32 object-contain" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gold/10 bg-gray-50 dark:bg-black/20 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-muted">تحديث حالة الطلب:</span>
                  <select 
                    value={selectedSubmission.status}
                    onChange={(e) => updateStatus(selectedSubmission.id, e.target.value)}
                    className={`text-xs font-bold px-4 py-2 rounded-xl border outline-none shadow-sm ${getStatusColor(selectedSubmission.status)}`}
                  >
                    <option value="pending">جديد</option>
                    <option value="processing">تحت الإجراء</option>
                    <option value="executing">قيد التنفيذ</option>
                    <option value="completed">مكتمل</option>
                    <option value="rejected">مرفوض</option>
                  </select>
                </div>
                
                {selectedSubmission.user_id && (
                  <button 
                    onClick={() => sendContract(selectedSubmission.user_id, selectedSubmission.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-white/5 border border-gold/20 text-gold rounded-xl text-xs font-bold hover:bg-gold hover:text-white transition-all shadow-sm"
                  >
                    <PenTool size={14} />
                    إرسال العقد للتوقيع
                  </button>
                )}
              </div>
              <Button onClick={() => setSelectedSubmission(null)} variant="ghost">إغلاق</Button>
            </div>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 p-6">
        <button 
          onClick={() => setStatsModalType('users')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-gold/30 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-muted`}>
            <Users size={18} />
            <span className="text-xs font-bold">إجمالي العملاء</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>{users.length}</div>
        </button>

        <button 
          onClick={() => setStatsModalType('all_submissions')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-gold/30 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-muted`}>
            <FileText size={18} />
            <span className="text-xs font-bold">إجمالي الطلبات</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>{submissions.length}</div>
        </button>

        <button 
          onClick={() => setStatsModalType('pending')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-amber-300 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-amber-600`}>
            <Clock size={18} />
            <span className="text-xs font-bold">طلبات جديدة</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>
            {submissions.filter(s => s.status === 'pending').length}
          </div>
        </button>

        <button 
          onClick={() => setStatsModalType('completed')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-green-300 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-green-600`}>
            <CheckCircle size={18} />
            <span className="text-xs font-bold">مكتملة</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>
            {submissions.filter(s => s.status === 'completed').length}
          </div>
        </button>

        <button 
          onClick={() => setStatsModalType('processing')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-blue-300 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-blue-600`}>
            <AlertCircle size={18} />
            <span className="text-xs font-bold">تحت الإجراء</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>
            {submissions.filter(s => s.status === 'processing').length}
          </div>
        </button>

        <button 
          onClick={() => setStatsModalType('executing')}
          className={`p-4 rounded-2xl border shadow-sm transition-all text-right bg-white dark:bg-[#12031a] border-gold/10 hover:border-purple-300 hover:shadow-md`}
        >
          <div className={`flex items-center gap-3 mb-2 text-purple-600`}>
            <AlertCircle size={18} />
            <span className="text-xs font-bold">قيد التنفيذ</span>
          </div>
          <div className={`text-2xl font-black text-brand dark:text-white`}>
            {submissions.filter(s => s.status === 'executing').length}
          </div>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 px-6 pb-6 overflow-hidden flex flex-col">
        <div className="bg-white dark:bg-[#12031a] rounded-3xl border border-gold/10 shadow-xl flex-1 flex flex-col overflow-hidden">
          
          {/* Tabs */}
          <div className="flex border-b border-gold/10">
            <button 
              onClick={() => setActiveTab('submissions')}
              className={`flex-1 py-4 text-sm font-bold transition-all border-b-2 ${activeTab === 'submissions' ? 'border-gold text-brand dark:text-gold bg-gold/5' : 'border-transparent text-muted hover:bg-gray-50 dark:hover:bg-white/5'}`}
            >
              <div className="flex items-center justify-center gap-2">
                <FileText size={18} />
                <span>إدارة الطلبات</span>
              </div>
            </button>
            <button 
              onClick={() => setActiveTab('users')}
              className={`flex-1 py-4 text-sm font-bold transition-all border-b-2 ${activeTab === 'users' ? 'border-gold text-brand dark:text-gold bg-gold/5' : 'border-transparent text-muted hover:bg-gray-50 dark:hover:bg-white/5'}`}
            >
              <div className="flex items-center justify-center gap-2">
                <Users size={18} />
                <span>قائمة العملاء</span>
              </div>
            </button>
          </div>

          {/* Toolbar */}
          <div className="p-4 border-b border-gold/5 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-4 w-full md:w-auto">
              <div className="relative w-full md:w-96">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
                <input 
                  type="text" 
                  placeholder={activeTab === 'submissions' ? "بحث بالاسم، البريد، أو رقم الطلب..." : "بحث باسم العميل أو البريد..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl text-sm focus:border-gold outline-none"
                />
              </div>
              {statusFilter !== 'all' && (
                <button 
                  onClick={() => setStatusFilter('all')}
                  className="px-3 py-1.5 bg-gold/10 text-gold rounded-lg text-[10px] font-bold hover:bg-gold/20 transition-all flex items-center gap-1"
                >
                  <X size={12} />
                  إلغاء فلترة الحالة
                </button>
              )}
            </div>
            {activeTab === 'submissions' && (
              <div className="flex items-center gap-2 w-full md:w-auto">
                <Filter size={18} className="text-muted" />
                <select 
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-gold"
                >
                  <option value="all">كل الأنواع</option>
                  <option value="waive_request">طلب إعفاء</option>
                  <option value="consultation_request">طلب استشارة</option>
                </select>
              </div>
            )}
          </div>

          {/* Table */}
          <div className="flex-1 overflow-auto custom-scrollbar">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="w-8 h-8 border-4 border-gold/30 border-t-gold rounded-full animate-spin"></div>
              </div>
            ) : activeTab === 'submissions' ? (
              filteredSubmissions.length > 0 ? (
                <table className="w-full text-right border-collapse">
                  <thead className="sticky top-0 bg-gray-50 dark:bg-black/20 z-10">
                    <tr className="text-xs font-bold text-muted uppercase tracking-wider">
                      <th className="p-4 border-b border-gold/5">العميل</th>
                      <th className="p-4 border-b border-gold/5">النوع</th>
                      <th className="p-4 border-b border-gold/5">التاريخ</th>
                      <th className="p-4 border-b border-gold/5">الحالة</th>
                      <th className="p-4 border-b border-gold/5">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/5">
                    {filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gold/10 text-gold flex items-center justify-center text-xs font-bold">
                              {sub.user_name?.[0] || '؟'}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-brand dark:text-white">{sub.user_name || 'زائر'}</div>
                              <div className="text-[10px] text-muted">{sub.user_email || 'بدون بريد'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="text-xs font-medium px-2 py-1 bg-gray-100 dark:bg-white/5 rounded-md">
                            {sub.type === 'waive_request' ? 'طلب إعفاء' : 'استشارة'}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="text-xs text-muted">{new Date(sub.timestamp).toLocaleDateString('ar-SA')}</div>
                          <div className="text-[10px] text-muted opacity-60">{new Date(sub.timestamp).toLocaleTimeString('ar-SA')}</div>
                        </td>
                        <td className="p-4">
                          <select 
                            value={sub.status}
                            onChange={(e) => updateStatus(sub.id, e.target.value)}
                            className={`text-[10px] font-bold px-2 py-1 rounded-full border outline-none ${getStatusColor(sub.status)}`}
                          >
                            <option value="pending">جديد</option>
                            <option value="processing">تحت الإجراء</option>
                            <option value="executing">قيد التنفيذ</option>
                            <option value="completed">مكتمل</option>
                            <option value="rejected">مرفوض</option>
                          </select>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => setSelectedSubmission(sub)}
                              className="p-2 hover:bg-gold/10 text-gold rounded-lg transition-colors" 
                              title="عرض التفاصيل"
                            >
                              <ExternalLink size={16} />
                            </button>
                            {sub.data?.attachments && sub.data.attachments.length > 0 && (
                              <button 
                                onClick={() => setSelectedSubmission(sub)}
                                className="p-2 hover:bg-gold/10 text-gold rounded-lg transition-colors" 
                                title="تحميل المرفقات"
                              >
                                <Download size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 text-muted">
                  <FileText size={48} className="opacity-10 mb-4" />
                  <p>{submissions.length === 0 ? "لا توجد طلبات مسجلة في النظام حالياً" : "لا توجد طلبات تطابق بحثك"}</p>
                  {submissions.length === 0 && (
                    <p className="text-[10px] mt-2">بمجرد قيام العملاء بتقديم طلبات، ستظهر هنا</p>
                  )}
                </div>
              )
            ) : (
              /* Users Table */
              filteredUsers.length > 0 ? (
                <table className="w-full text-right border-collapse">
                  <thead className="sticky top-0 bg-gray-50 dark:bg-black/20 z-10">
                    <tr className="text-xs font-bold text-muted uppercase tracking-wider">
                      <th className="p-4 border-b border-gold/5">العميل</th>
                      <th className="p-4 border-b border-gold/5">البريد الإلكتروني</th>
                      <th className="p-4 border-b border-gold/5">تاريخ التسجيل</th>
                      <th className="p-4 border-b border-gold/5">إجمالي الطلبات</th>
                      <th className="p-4 border-b border-gold/5">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/5">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-brand text-gold flex items-center justify-center text-xs font-bold">
                              {u.name?.[0] || '؟'}
                            </div>
                            <div className="text-sm font-bold text-brand dark:text-white">{u.name}</div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-sm text-muted">{u.email}</div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs text-muted">{new Date(u.created_at).toLocaleDateString('ar-SA')}</div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs font-bold text-brand dark:text-white">
                            {submissions.filter(s => s.user_id === u.id).length}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => { setActiveTab('submissions'); setSearchTerm(u.email); }}
                              className="p-2 hover:bg-gold/10 text-gold rounded-lg transition-colors" 
                              title="عرض طلبات هذا العميل"
                            >
                              <FileText size={16} />
                            </button>
                            <button 
                              onClick={() => sendContract(u.id, '')}
                              className="p-2 hover:bg-gold/10 text-gold rounded-lg transition-colors" 
                              title="إرسال عقد للتوقيع"
                            >
                              <PenTool size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 text-muted">
                  <Users size={48} className="opacity-10 mb-4" />
                  <p>لا يوجد عملاء مسجلين حالياً</p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
