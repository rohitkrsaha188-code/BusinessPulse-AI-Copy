import { Link } from "react-router-dom";
import { Zap, TrendingUp, Brain, Upload, BarChart2, Shield } from "lucide-react";

export default function LandingPage() {
  const features = [
    { icon: Upload, title: "Upload CSV / Excel", desc: "Drag and drop your sales files. We handle the rest." },
    { icon: BarChart2, title: "Instant Analytics", desc: "Revenue, profit, product and customer insights in seconds." },
    { icon: Brain, title: "AI Recommendations", desc: "Gemini AI reads your data and delivers actionable advice." },
    { icon: TrendingUp, title: "Track Growth", desc: "Compare periods, spot trends, find opportunities." },
    { icon: Shield, title: "Secure & Private", desc: "Your business data never leaves your account." },
    { icon: Zap, title: "PDF Reports", desc: "One-click business reports you can share or print." },
  ];

  return (
    <div className="min-h-screen bg-navy-950">
      {/* Nav */}
      <nav className="border-b border-navy-700 px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-brand-blue to-brand-purple rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-navy-950" />
          </div>
          <span className="font-bold text-white">BusinessPulse AI</span>
        </div>
        <div className="flex gap-3">
          <Link to="/login" className="btn-secondary text-sm">Sign In</Link>
          <Link to="/register" className="btn-primary text-sm">Get Started</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-brand-blue/10 border border-brand-blue/30 rounded-full text-brand-blue text-xs font-medium mb-6">
          <Zap className="w-3 h-3" />
          Powered by Google Gemini AI
        </div>
        <h1 className="text-5xl md:text-6xl font-extrabold text-white leading-tight mb-6">
          Turn Sales Data Into<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-blue to-brand-purple">
            Smarter Decisions
          </span>
        </h1>
        <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-10">
          Upload your Excel or CSV sales files and get instant analytics dashboards,
          AI-powered insights, and practical recommendations — all in one place.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/register" className="btn-primary text-base px-8 py-3 rounded-xl">
            Start Free →
          </Link>
          <Link to="/login" className="btn-secondary text-base px-8 py-3 rounded-xl">
            Sign In
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card hover:border-brand-blue/40 transition-colors">
              <div className="w-10 h-10 bg-brand-blue/10 rounded-lg flex items-center justify-center mb-4">
                <Icon className="w-5 h-5 text-brand-blue" />
              </div>
              <h3 className="text-base font-semibold text-white mb-2">{title}</h3>
              <p className="text-sm text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-navy-700 py-6 text-center text-xs text-slate-500">
        © 2026 BusinessPulse AI — Built for the AWS Hackathon
      </footer>
    </div>
  );
}
