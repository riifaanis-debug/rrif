import React, { useState, useRef, useEffect } from 'react';
import { X, CheckCircle, Download, Printer, ShieldCheck, PenTool, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from './Shared';
import { useAuth } from '../contexts/AuthContext';

interface ContractPageProps {
  submissionId: string;
  onClose: () => void;
}

const ContractPage: React.FC<ContractPageProps> = ({ submissionId, onClose }) => {
  const { token, user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isAlreadySigned, setIsAlreadySigned] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [submission, setSubmission] = useState<any>(null);

  useEffect(() => {
    const fetchSubmission = async () => {
      try {
        const res = await fetch(`/api/submissions/${submissionId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSubmission(data);
          if (data.signature_data) {
            setIsAlreadySigned(true);
          }
        } else {
          alert('فشل تحميل بيانات العقد');
          onClose();
        }
      } catch (error) {
        console.error('Error fetching submission:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (token && submissionId) {
      fetchSubmission();
    }
  }, [token, submissionId]);

  useEffect(() => {
    if (!isLoading && submission) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#22042C';
      }
      
      const resizeCanvas = () => {
        const parent = canvas.parentElement;
        if (parent) {
          canvas.width = parent.clientWidth;
          canvas.height = 150;
          if (ctx) {
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#22042C';
          }
        }
      };
      
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      return () => window.removeEventListener('resize', resizeCanvas);
    }
  }, [isLoading, submission]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    setHasSignature(true);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasSignature(false);
    }
  };

  const handleSignSubmit = async () => {
    if (!hasSignature) {
      alert('يرجى التوقيع أولاً');
      return;
    }
    
    setIsSubmitting(true);
    const signatureData = canvasRef.current?.toDataURL();
    if (signatureData) {
      try {
        const res = await fetch('/api/submit-signature', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ submissionId, signature: signatureData })
        });

        if (res.ok) {
          setIsSuccess(true);
          setTimeout(() => {
            onClose();
          }, 3000);
        } else {
          alert('فشل حفظ التوقيع');
        }
      } catch (error) {
        console.error('Error submitting signature:', error);
      }
    }
    setIsSubmitting(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fcfaf7] flex flex-col items-center justify-center p-6">
        <Loader2 className="w-12 h-12 text-brand animate-spin mb-4" />
        <p className="text-brand font-bold font-['Tajawal']">جاري تحميل العقد...</p>
      </div>
    );
  }

  if (!submission) return null;

  return (
    <div className="min-h-screen bg-[#fcfaf7] flex flex-col overflow-x-hidden print-container">
      {/* Top Navigation Bar */}
      <div className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-50 shadow-sm print-hidden">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-[#22042C] rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg shadow-brand/20">
            <ShieldCheck className="text-[#C5A059]" size={18} />
          </div>
          <div>
            <h2 className="text-[13px] sm:text-[15px] font-bold text-[#22042C] font-['Tajawal']">بوابة توقيع العقود الإلكترونية</h2>
            <p className="text-[9px] sm:text-[10px] text-muted font-medium">عقد رقم: {submissionId}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button 
            onClick={() => window.print()}
            className="p-2 text-muted hover:text-brand hover:bg-gray-50 rounded-lg transition-all print:hidden" 
            title="طباعة"
          >
            <Printer size={18} />
          </button>
          <button 
            onClick={() => window.print()}
            className="p-2 text-muted hover:text-brand hover:bg-gray-50 rounded-lg transition-all print:hidden" 
            title="تحميل PDF"
          >
            <Download size={18} />
          </button>
          <div className="w-px h-6 bg-gray-100 mx-1 hidden sm:block" />
          <button 
            onClick={onClose} 
            className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-gray-50 text-muted hover:bg-red-50 hover:text-red-500 rounded-lg sm:rounded-xl transition-all"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 sm:p-10 scrollbar-hide print:p-0">
        <div className="max-w-4xl mx-auto bg-white shadow-[0_10px_40px_rgba(0,0,0,0.03)] border border-gray-100 rounded-[24px] p-6 sm:p-16 relative overflow-hidden font-['Tajawal'] print:shadow-none print:border-none print:rounded-none print:p-0">
          
          {/* Watermark Logo */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none rotate-[-15deg]">
            <img src="/logo.png" alt="" className="w-[300px] sm:w-[400px]" />
          </div>

          {/* Document Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 mb-12 sm:mb-16 relative">
            <div className="text-right">
              <img src="/logo.png" alt="Rifans Logo" className="h-10 sm:h-12 mb-4" />
              <div className="space-y-1">
                <p className="text-[11px] sm:text-[12px] font-bold text-[#22042C]">شركة ريفانس المالية</p>
                <p className="text-[9px] sm:text-[10px] text-muted">الرياض، المملكة العربية السعودية</p>
                <p className="text-[9px] sm:text-[10px] text-muted">سجل تجاري: 7038821125</p>
              </div>
            </div>
            <div className="text-right sm:text-left w-full sm:w-auto">
              <div className="bg-[#22042C] text-white px-4 py-2 rounded-lg text-[11px] sm:text-[12px] font-bold mb-2 inline-block">
                عقد تقديم خدمات
              </div>
              <p className="text-[9px] sm:text-[10px] text-muted">التاريخ: {new Date(submission.timestamp).toLocaleDateString('ar-SA')}</p>
            </div>
          </div>

          {/* Contract Body */}
          <div className="space-y-8 sm:space-y-10 text-right dir-rtl relative">
            <div className="text-center mb-10 sm:mb-12">
              <h1 className="text-[20px] sm:text-[26px] font-black text-[#22042C] mb-3">عقد تفويض ومتابعة طلب إعفاء من المنتجات التمويلية</h1>
              <div className="w-20 sm:w-24 h-1 bg-[#C5A059] mx-auto rounded-full" />
              <div className="mt-4 flex flex-wrap justify-center gap-4 sm:gap-8 text-[10px] sm:text-[12px] text-muted font-bold">
                <span>رقم العقد: {submissionId}</span>
                <span>تاريخ العقد: {new Date(submission.timestamp).toLocaleDateString('ar-SA')}</span>
              </div>
            </div>

            <div className="space-y-6 sm:space-y-8 text-[13px] sm:text-[15px] text-[#22042C] leading-[1.8]">
              <section className="bg-gray-50/50 p-4 sm:p-6 rounded-2xl border border-gray-100">
                <h3 className="font-bold text-[15px] sm:text-[17px] mb-4 text-[#C5A059] flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#C5A059]" />
                  الطرف الأول:
                </h3>
                <div className="space-y-2 pr-2 sm:pr-4">
                  <p><strong>الاسم:</strong> شركة ريفانس المالية – شركة ذات مسؤولية محدودة</p>
                  <p><strong>الرقم الوطني الموحد:</strong> 7038821125</p>
                  <p><strong>ويمثلها في هذا العقد:</strong> AZZAH ALBIDDI بصفته: المدير العام – بموجب تفويض رقم: DLG398908</p>
                </div>
              </section>

              <section className="bg-gray-50/50 p-4 sm:p-6 rounded-2xl border border-gray-100">
                <h3 className="font-bold text-[15px] sm:text-[17px] mb-4 text-[#C5A059] flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#C5A059]" />
                  الطرف الثاني:
                </h3>
                <div className="space-y-2 pr-2 sm:pr-4">
                  <p><strong>الاسم:</strong> {user?.name || '____________________'}</p>
                  <p><strong>الهوية:</strong> {user?.nationalId || '____________________'}</p>
                  <p><strong>الجوال:</strong> {user?.mobile || '____________________'}</p>
                </div>
              </section>

              <section>
                <h3 className="font-bold text-[15px] sm:text-[17px] mb-4 text-[#C5A059] flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#C5A059]" />
                  التمهيد:
                </h3>
                <p className="pr-2 sm:pr-4 text-justify">
                  حيث إن الطرف الثاني قد تقدم وأفاد بأن لديه عجزًا طبيًا مثبتًا بموجب تقارير رسمية صادرة من الجهات الطبية المختصة، وحيث إن الطرف الأول لديه لجان متخصصة ذات الخبرة والكفاءة المهنية العالية في مجال نزاعات الجهات التمويلية، ويضم نخبة من اللجان القانونية المؤهلة القادرة على دراسة الطلبات، وتدقيق المستندات والتقارير الطبية، ومتابعة الإجراءات بشكل رسمي ونظامي مع البنوك والمصارف والجهات التمويلية والهيئات الطبية وكافة الجهات التنظيمية ذات العلاقة، وحيث إن الطرف الثاني يرغب بتفويض الطرف الأول في تقديم ومتابعة طلب الإعفاء من الالتزامات التمويلية القائمة لدى البنوك والمصارف، وحيث إن الطرف الأول قد أثبت جدارته المهنية من خلال ما يملكه من لجان متخصصة وخبرات عملية في إدارة طلبات العملاء المقدمة إلى الجهات التمويلية بما يحقق نتائج إيجابية تسهم في حفظ حقوق العملاء وتحقيق مصالحهم، وحيث إن هذا العقد يعد جزءًا لا يتجزأ من هذا التفويض ومفسرًا لبنوده، فقد اتفق الطرفان، وهما بكامل الأهلية المعتبرة شرعًا ونظامًا، على إبرام هذا العقد وفقًا لما يلي:
                </p>
              </section>

              <div className="space-y-8 sm:space-y-10">
                <h2 className="text-center text-[18px] sm:text-[20px] font-black text-[#22042C] border-b-2 border-[#C5A059] pb-2 inline-block">بنود العقد التفصيلية</h2>
                
                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (1): حجية التعامل الإلكتروني</h3>
                  <p className="pr-2 sm:pr-4">يقر الطرفان ويوافقان على إبرام هذا العقد باستخدام الوسائل الإلكترونية (البريد الإلكتروني، الرسائل النصية، التوقيع الإلكتروني، الرسائل عبر منصة نافذ)، وذلك وفقًا لنظام التعاملات الإلكترونية السعودي، ولها ذات الحجية القانونية للتوقيع اليدوي أمام كافة الجهات الرسمية والقضائية.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (2): موضوع العقد والتفويض</h3>
                  <p className="pr-2 sm:pr-4">يفوض الطرف الثاني بموجب هذا العقد تفويضًا صريحًا ومباشرًا وقابلًا للتنفيذ للطرف الأول في استلام وتقديم ومتابعة طلب الإعفاء المقدم من الطرف الثاني لدى البنك الأهلي السعودي، وذلك فيما يتعلق بمنتجات التمويل الموضحة أدناه:</p>
                  <div className="mt-4 p-4 border border-gray-200 rounded-xl bg-gray-50/30 space-y-4">
                    <p className="font-bold text-[13px] sm:text-[14px]">تفاصيل المديونية المشمولة بالتفويض:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-3 bg-white rounded-lg border border-gray-100">
                        <p className="text-[12px] sm:text-[13px] font-bold mb-1">أولًا: التمويل العقاري</p>
                        <p className="text-[10px] sm:text-[11px] text-muted">رقم الحساب: ____________________</p>
                        <p className="text-[10px] sm:text-[11px] text-muted">المبلغ: ____________________</p>
                      </div>
                      <div className="p-3 bg-white rounded-lg border border-gray-100">
                        <p className="text-[12px] sm:text-[13px] font-bold mb-1">ثانيًا: التمويل الشخصي</p>
                        <p className="text-[10px] sm:text-[11px] text-muted">رقم الحساب: ____________________</p>
                        <p className="text-[10px] sm:text-[11px] text-muted">المبلغ: ____________________</p>
                      </div>
                    </div>
                    <p className="font-bold text-brand text-[13px] sm:text-[14px]">إجمالي المديونية: ____________________</p>
                  </div>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (3): نطاق التفويض</h3>
                  <p className="pr-2 sm:pr-4">يشمل التفويض الممنوح للطرف الأول الصلاحيات التالية: الاطلاع على التقارير الطبية والمستندات الرسمية، التواصل مع البنوك والجهات التمويلية، رفع الطلبات ومتابعتها، إعداد المذكرات القانونية، والحضور النظامي عند الحاجة.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (4): التزامات الطرف الأول</h3>
                  <p className="pr-2 sm:pr-4">يلتزم الطرف الأول بالمحافظة على سرية بيانات الطرف الثاني، بذل أقصى درجات العناية المهنية، رفع الطلبات بصيغة رسمية تعزز فرص القبول، وإبلاغ الطرف الثاني بالمستجدات دوريًا.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (5): التزامات الطرف الثاني</h3>
                  <p className="pr-2 sm:pr-4">يلتزم الطرف الثاني بتقديم كافة المستندات والبيانات الصحيحة، التعاون مع الطرف الأول لاستكمال النواقص، والالتزام بسداد الأتعاب المستحقة وفقًا لأحكام العقد.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (6): المستحقات المالية والأتعاب</h3>
                  <p className="pr-2 sm:pr-4">تستحق أتعاب الطرف الأول بعد صدور قرار الإعفاء النهائي وإصدار خطاب المخالصة المالية، وفي حال صدور قرار القبول يستحق الطرف الأول نسبة مقطوعة قدرها (4%) من إجمالي المبالغ المعفاة فعليًا. وفي حال عدم قبول الطلب، لا يحق للطرف الأول المطالبة بأي أتعاب.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (7): مدة العقد</h3>
                  <p className="pr-2 sm:pr-4">يبدأ العمل بهذا العقد من تاريخ توقيعه، ويستمر ساريًا حتى قبول طلب الإعفاء، ما لم يتم إنهاؤه باتفاق مكتوب بين الطرفين أو وفقًا للأنظمة.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (8): سند لأمر وإقرار دين واجب النفاذ</h3>
                  <p className="pr-2 sm:pr-4">اتفق الطرفان على أن يعد هذا العقد بمثابة سند لأمر واجب النفاذ وفقًا لأحكام نظام الأوراق التجارية ونظام التنفيذ السعودي، ويقر الطرف الثاني التزامه بسداد أتعاب الطرف الأول بنسبة (4%) من إجمالي مبلغ المنتجات التمويلية التي يتم إعفاؤه منها.</p>
                  <div className="mt-2 p-4 bg-brand/5 rounded-xl border border-brand/10 text-[12px] sm:text-[13px] space-y-1">
                    <p><strong>رقم السند:</strong> {submissionId.replace('RF-', 'SN-')}</p>
                    <p><strong>قيمة السند:</strong> تمثل نسبة (4%) من إجمالي مبالغ المنتجات التمويلية المعفاة فعليًا.</p>
                    <p><strong>تاريخ الاستحقاق:</strong> فور قبول طلب الإعفاء واستلام خطاب المخالصة المالية.</p>
                    <p><strong>مكان الوفاء:</strong> مدينة جدة – المملكة العربية السعودية.</p>
                  </div>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (9): أحكام عامة</h3>
                  <p className="pr-2 sm:pr-4">يخضع هذا العقد لأنظمة المملكة العربية السعودية، ولا يعد أي تعديل نافذًا إلا إذا كان مكتوبًا وموقعًا من الطرفين.</p>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (10): الإقرار والتنازل عن الدفوع</h3>
                  <p className="pr-2 sm:pr-4">يقر الطرف الثاني إقرارًا صريحًا ونهائيًا بما يلي:</p>
                  <ul className="list-disc list-inside pr-4 sm:pr-8 space-y-1">
                    <li>صحة جميع البيانات والمستندات المقدمة منه.</li>
                    <li>صحة احتساب الأتعاب وفق النسبة المتفق عليها.</li>
                    <li>التنازل عن أي دفوع أو منازعات تتعلق بسند لأمر متى ما تم إصداره عبر منصة نافذ وفق أحكام هذا العقد.</li>
                    <li>عدم الطعن أو الاعتراض على التنفيذ أمام محكمة التنفيذ إلا في الحدود التي يجيزها النظام.</li>
                  </ul>
                </section>

                <section>
                  <h3 className="font-bold text-[14px] sm:text-[16px] text-[#C5A059] mb-2">المادة (11): الإقرار والقبول النهائي</h3>
                  <p className="pr-2 sm:pr-4">يقر الطرف الثاني بما يلي: اطلاعه الكامل على العقد وفهمه لآثاره، صحة التفويض الممنوح، صحة احتساب الأتعاب، وأن هذا الإقرار حجة قاطعة وملزمة أمام جميع الجهات القضائية والتنفيذية.</p>
                </section>
              </div>

              <div className="mt-16 sm:mt-20 pt-10 border-t border-gray-100 grid grid-cols-2 gap-6 sm:gap-12">
                <div className="text-center space-y-4">
                  <p className="font-bold text-[12px] sm:text-[14px] text-[#22042C]">توقيع الطرف الأول</p>
                  <div className="h-20 sm:h-24 flex flex-col items-center justify-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                    <img src="/logo.png" alt="Rifans Logo" className="h-8 sm:h-10 opacity-30 grayscale" />
                    <p className="text-[8px] sm:text-[9px] text-muted mt-2">شركة ريفانس المالية</p>
                  </div>
                </div>
                <div className="text-center space-y-4">
                  <p className="font-bold text-[12px] sm:text-[14px] text-[#22042C]">توقيع الطرف الثاني</p>
                  <div className="h-20 sm:h-24 bg-gray-50 rounded-2xl border border-dashed border-gray-200 flex items-center justify-center relative overflow-hidden">
                    {isSuccess || isAlreadySigned ? (
                      <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
                        {isAlreadySigned && submission.signature_data ? (
                          <img src={submission.signature_data} alt="Signature" className="h-12 sm:h-16 object-contain" />
                        ) : (
                          <CheckCircle className="text-green-500 mb-1" size={20} />
                        )}
                        <span className="text-green-600 font-bold text-[10px] sm:text-[11px]">تم التوقيع إلكترونياً</span>
                        <span className="text-[7px] sm:text-[8px] text-muted mt-1">
                          {new Date(submission.signed_at || submission.timestamp).toLocaleString('ar-SA')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] sm:text-[11px] text-muted italic">بانتظار توقيع العميل...</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Authorization Letter Section */}
              <div className="mt-16 sm:mt-20 pt-12 sm:pt-16 border-t-4 border-double border-gray-200">
                <div className="text-center mb-8 sm:mb-10">
                  <h2 className="text-[18px] sm:text-[22px] font-black text-[#22042C]">خطاب التفويض</h2>
                  <div className="w-12 sm:w-16 h-1 bg-[#C5A059] mx-auto rounded-full mt-2" />
                </div>
                
                <div className="space-y-6 text-[13px] sm:text-[14px] leading-relaxed">
                  <p className="font-bold">أنا الموقع أدناه:</p>
                  <p>أفوض مجموعة ريفانس المالية (المجموعة) ومن تفوضه المجموعة رسميًا على أي معلومات ووثائق تخصني ومتابعة طلب الإعفاء من الجهات المختصة، واعتمادًا على ذلك يشمل التفويض الحصول على:</p>
                  <p className="bg-gray-50 p-4 rounded-xl border border-gray-100 italic text-[12px] sm:text-[13px]">
                    (المعلومات الشخصية، المعلومات المصرفية، التقارير الطبية، مشهد تقييم إعاقة، خطاب إنهاء الخدمة، وأي معلومات أخرى ضرورية) من المعلومات والوثائق المقدمة مني.
                  </p>
                  <p>كما أفوض المجموعة بالإفصاح عن هذه المعلومات حسب ما تراه مناسبًا لأي طرف ذي علاقة.</p>
                  <p>أوافق على أن أي نسخة من هذه الوثائق أو المعلومات الصادرة عنها تعتبر نسخة أصلية.</p>
                  <p>أقر بأنني قرأت خطاب التفويض وأوافق على أن يتم جمع ومعالجة البيانات وفق سياسة الخصوصية المعتمدة في موقع مجموعة ريفانس المالية، والتي أقر بالالتزام بها.</p>
                  <p>وأتعهد بإحضار وتسليم أي مستندات إضافية تطلبها المجموعة أو الجهات التمويلية أو الجهات ذات العلاقة خلال مدة لا تتجاوز (30) يومًا من تاريخ تقديم الطلب.</p>
                  <p className="text-muted text-[11px] sm:text-[12px]">تم إعداد هذا الإقرار باللغتين العربية والإنجليزية، وفي حال التعارض تكون النسخة العربية هي المعتمدة.</p>
                  <p className="font-bold text-brand pt-4 border-t border-gray-100">وأقر بأنني قرأت وفهمت كل ما جاء في هذه الورقة، وعلى ذلك أوقع.</p>
                  
                  <div className="mt-8 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
                    <div className="space-y-1">
                      <p><strong>الاسم:</strong> {user?.name || '____________________'}</p>
                      <p><strong>رقم الهوية الوطنية:</strong> {user?.nationalId || '____________________'}</p>
                    </div>
                    <div className="w-full sm:w-40 h-16 border-b-2 border-dotted border-brand flex items-center justify-center">
                      {(isSuccess || isAlreadySigned) && <span className="text-green-600 text-[10px] font-bold">موقع إلكترونياً</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Signature Action Bar */}
      {(!isSuccess && !isAlreadySigned) && (
        <div className="bg-white border-t border-gray-100 p-4 sm:p-8 sticky bottom-0 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] print-hidden">
          <div className="max-w-4xl mx-auto flex flex-col lg:flex-row gap-6 lg:gap-12 items-center">
            
            {/* Signature Pad */}
            <div className="flex-1 w-full">
              <div className="flex justify-between items-center mb-3">
                <label className="text-[12px] sm:text-[13px] font-bold text-[#22042C] flex items-center gap-2 font-['Tajawal']">
                  <PenTool size={16} className="text-[#C5A059]" />
                  يرجى التوقيع في المربع أدناه:
                </label>
                <button 
                  onClick={clearSignature} 
                  className="text-[10px] sm:text-[11px] font-bold text-red-500 hover:bg-red-50 px-3 py-1 rounded-lg transition-all"
                >
                  مسح التوقيع
                </button>
              </div>
              <div className="bg-[#fcfaf7] border-2 border-dashed border-gray-200 rounded-2xl h-[120px] sm:h-[140px] relative shadow-inner group transition-all focus-within:border-[#C5A059]/50">
                <canvas
                  ref={canvasRef}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-full cursor-crosshair"
                />
                {!hasSignature && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30">
                    <p className="text-[11px] sm:text-[12px] text-muted font-['Tajawal']">ارسم توقيعك هنا</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="w-full lg:w-[300px] flex flex-col gap-3">
              <Button 
                onClick={handleSignSubmit} 
                disabled={!hasSignature || isSubmitting}
                className="w-full py-4 bg-[#22042C] text-white rounded-2xl font-bold shadow-xl shadow-brand/20 hover:bg-brand/90 disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center gap-2 font-['Tajawal']"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    جاري الحفظ...
                  </>
                ) : (
                  <>
                    اعتماد التوقيع والإرسال
                    <ArrowRight size={18} className="rotate-180" />
                  </>
                )}
              </Button>
              <button 
                onClick={onClose}
                className="w-full py-2 text-[12px] sm:text-[13px] font-bold text-muted hover:text-brand transition-all font-['Tajawal']"
              >
                إلغاء ومراجعة لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Overlay */}
      {isSuccess && (
        <div className="fixed inset-0 bg-white/95 backdrop-blur-md flex items-center justify-center z-[100] animate-in fade-in duration-500 print-hidden">
          <div className="text-center p-6 sm:p-10 max-w-sm">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-green-100">
              <CheckCircle className="text-green-500" size={40} />
            </div>
            <h3 className="text-[20px] sm:text-[24px] font-black text-[#22042C] mb-3 font-['Tajawal']">تم التوقيع بنجاح</h3>
            <p className="text-[13px] sm:text-[14px] text-muted leading-relaxed font-['Tajawal']">
              شكراً لك {user?.name.split(' ')[0]}، تم اعتماد توقيعك الإلكتروني بنجاح وإرسال النسخة الموقعة إلى النظام.
            </p>
            <div className="mt-8 h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 animate-[progress_3s_linear]" style={{ width: '100%' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractPage;
