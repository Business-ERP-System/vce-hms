import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock, User, Eye, EyeOff, ShieldCheck, Activity, ArrowRight, Building2,
  Server, Database, ChevronDown, CheckCircle2, AlertCircle, Download, Languages
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { UserRole } from '../types';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { branches } = useData();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [branch, setBranch] = useState(branches[0]?.name || 'Main Campus');
  const [language, setLanguage] = useState('English (US)');
  const [formData, setFormData] = useState({ username: '', password: '', role: UserRole.SUPER_ADMIN });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    // Keep the existing authentication behavior unchanged.
    setTimeout(() => {
      if (formData.username && formData.password) {
        login(formData.username, formData.role);
        navigate('/');
      } else {
        setError('Invalid credentials. Please verify your Employee ID / Username and Password.');
        setIsLoading(false);
      }
    }, 1500);
  };

  const features = [
    { icon: ShieldCheck, title: 'Secure Access', description: 'Protected hospital information' },
    { icon: Database, title: 'Unified Medical Records', description: 'Connected clinical operations' },
    { icon: Server, title: 'Intelligent Management', description: 'Efficient hospital workflows' }
  ];

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-cover bg-center bg-no-repeat px-3 py-4 font-sans selection:bg-teal-500/20 selection:text-slate-900 sm:px-6 sm:py-6 lg:flex lg:items-center lg:justify-center lg:p-4" style={{ backgroundImage: "linear-gradient(rgba(246,250,250,0.38), rgba(246,249,252,0.42)), url('/eye-care-login-background.png')" }}>
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 mx-auto flex w-full max-w-[1420px] flex-col overflow-hidden rounded-[1.75rem] border border-white/80 bg-white shadow-[0_30px_90px_-28px_rgba(15,23,42,0.34)] lg:w-[74vw] lg:h-[min(620px,calc(100dvh-2rem))] lg:min-h-0 lg:flex-row"
      >
        {/* Hospital product branding */}
        <section className="flex flex-col justify-between border-b border-slate-200 bg-gradient-to-br from-teal-50/95 to-slate-50/95 p-3 sm:p-5 lg:w-[43%] lg:border-b-0 lg:border-r lg:p-4 xl:p-5">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm"><Activity size={29} /></div>
              <div>
                <h1 className="text-[1.35rem] font-black uppercase leading-none tracking-tight text-slate-900 sm:text-[1.45rem]">Visionary</h1>
                <p className="mt-1.5 text-[0.66rem] font-black uppercase tracking-[0.2em] text-teal-700">HMS ERP System</p>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 lg:mt-5">
              <p className="mb-2 text-[0.74rem] font-bold uppercase tracking-[0.12em] text-teal-700">Hospital Management Platform</p>
              <h2 className="max-w-lg text-[1.85rem] font-bold leading-[1.05] tracking-tight text-slate-900 sm:text-[2.1rem] xl:text-[2.15rem]">
                Intelligent<br />
                Eye Care<br />
                <span className="text-teal-700">Management.</span>
              </h2>
              <p className="mt-2.5 max-w-md text-[0.82rem] leading-relaxed text-slate-600">A unified hospital management platform designed for modern eye care operations.</p>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-2.5 sm:mt-5 sm:pt-3 lg:mt-4">
              {features.map(feature => <div key={feature.title} className="flex items-center gap-3">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-teal-100 bg-white text-teal-700"><feature.icon size={19} /></div>
                <div><h3 className="text-[0.82rem] font-bold text-slate-900">{feature.title}</h3><p className="text-[0.74rem] text-slate-600">{feature.description}</p></div>
              </div>)}
            </div>
          </div>
          <p className="mt-3 border-t border-slate-200 pt-2 text-[0.74rem] font-semibold uppercase tracking-[0.1em] text-slate-700 lg:mt-2">Visionary · HMS Enterprise</p>
        </section>

        {/* Staff login and separate patient portal */}
        <section className="flex min-h-0 flex-1 flex-col justify-center bg-white/95 p-3 sm:p-4 lg:w-[57%] lg:overflow-y-auto lg:p-3 xl:p-3">
          <div className="mx-auto w-full max-w-[560px]">
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[0.74rem] font-semibold text-emerald-800"><span className="h-2 w-2 rounded-full bg-emerald-500" />System Operational</div>
              <button type="button" className="inline-flex items-center gap-1.5 text-[0.74rem] font-medium text-slate-600 transition-colors hover:text-slate-900" aria-label={`Language: ${language}`}><Languages size={16} />{language}<ChevronDown size={15} /></button>
            </div>

            <div className="mb-1.5">
              <h2 className="text-[2.1rem] font-bold tracking-tight text-slate-900">Staff Login</h2>
              <p className="mt-1 text-[0.82rem] text-slate-600">Sign in to access your hospital workspace.</p>
            </div>

            <AnimatePresence mode="wait">
              {error && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} role="alert" className="mb-3 flex items-center gap-2.5 overflow-hidden rounded-xl border border-rose-200 bg-rose-50 p-3 text-[0.76rem] font-semibold text-rose-700"><AlertCircle size={18} />{error}</motion.div>}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="space-y-1">
              <div className="space-y-1">
                <label htmlFor="login-branch" className="text-[0.74rem] font-semibold text-slate-700">Select Branch</label>
                <div className="relative"><Building2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><select id="login-branch" className="h-[42px] w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-[0.74rem] font-semibold text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" value={branch} onChange={event => setBranch(event.target.value)}>{branches.map(item => <option key={item.id} value={item.name}>{item.name}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} /></div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-username" className="text-[0.74rem] font-semibold text-slate-700">Employee ID / Username</label>
                <div className="relative"><User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={19} /><input id="login-username" required autoComplete="username" type="text" className="h-[42px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-[0.82rem] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Enter your employee ID or username" value={formData.username} onChange={event => setFormData({ ...formData, username: event.target.value })} /></div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-[0.74rem] font-semibold text-slate-700">Password</label>
                <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={19} /><input id="login-password" required autoComplete="current-password" type={showPassword ? 'text' : 'password'} className="h-[42px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-11 text-[0.82rem] font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100" placeholder="Enter your password" value={formData.password} onChange={event => setFormData({ ...formData, password: event.target.value })} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-600 transition hover:text-teal-700">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <label className="group flex cursor-pointer items-center gap-2.5"><span className="relative flex h-5 w-5 items-center justify-center"><input type="checkbox" className="peer h-5 w-5 appearance-none rounded-md border border-slate-300 bg-white transition checked:border-teal-700 checked:bg-teal-700 focus:ring-2 focus:ring-teal-200" /><CheckCircle2 className="pointer-events-none absolute h-3.5 w-3.5 text-white opacity-0 transition peer-checked:opacity-100" /></span><span className="text-[0.74rem] font-medium text-slate-700 transition group-hover:text-slate-900">Remember me</span></label>
                <a href="#" className="text-[0.74rem] font-semibold text-teal-700 transition hover:text-teal-900 hover:underline">Forgot Password?</a>
              </div>

              <button type="submit" disabled={isLoading} className="mt-0.5 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-teal-700 text-[0.82rem] font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70">
                {isLoading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <>Sign In <ArrowRight size={17} /></>}
              </button>
            </form>

            <div className="my-1.5 border-t border-slate-200" />
            <button type="button" onClick={() => navigate('/portal')} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-1.5 text-left transition hover:border-teal-300 hover:bg-teal-50/50">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-white text-teal-700"><Download size={20} /></span><span><span className="block text-[0.82rem] font-bold text-slate-800">Patient Portal</span><span className="mt-0.5 block text-[0.74rem] text-slate-600">Download Reports</span></span>
            </button>

            <footer className="mt-1.5 border-t border-slate-100 pt-1 text-center">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-slate-500">Developed by</p>
              <p className="mt-0.5 text-[0.74rem] font-black uppercase tracking-wide text-slate-800">Business ERP System</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.65rem] font-medium text-slate-600"><a href="tel:+8801738658455" className="hover:text-teal-700">+8801738658455</a><span aria-hidden="true" className="text-slate-300">·</span><a href="https://www.businesserpsystem.com" target="_blank" rel="noopener noreferrer" className="text-teal-700 hover:underline">www.businesserpsystem.com</a></div>
            </footer>
          </div>
        </section>
      </motion.section>
    </main>
  );
};

export default Login;
