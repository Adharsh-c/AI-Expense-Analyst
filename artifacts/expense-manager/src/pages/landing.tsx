import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Sparkles, TrendingUp, ShieldCheck, BarChart3 } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      {/* Nav */}
      <header className="border-b px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-lg text-foreground">
          <div className="w-8 h-8 bg-primary text-primary-foreground rounded-md flex items-center justify-center">
            <span className="font-serif italic">E</span>
          </div>
          Expense AI
        </div>
        <div className="flex items-center gap-3">
          <Link href="/sign-in">
            <Button variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link href="/sign-up">
            <Button size="sm">Get started</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          AI-powered budgeting
        </div>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight max-w-3xl leading-tight">
          Master your money with the{" "}
          <span className="text-primary">50/30/20</span> rule
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">
          Track expenses, get real-time AI analysis, and automatically flag
          unnecessary spending — all in one beautiful dashboard.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link href="/sign-up">
            <Button size="lg" className="px-8">
              Start for free
            </Button>
          </Link>
          <Link href="/sign-in">
            <Button variant="outline" size="lg" className="px-8">
              Sign in
            </Button>
          </Link>
        </div>

        {/* Features */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl w-full text-left">
          {[
            {
              icon: TrendingUp,
              title: "50/30/20 Budgeting",
              desc: "Automatically allocate your income into needs, wants, and savings using the proven rule.",
            },
            {
              icon: Sparkles,
              title: "AI Financial Advisor",
              desc: "Stream real-time GPT analysis of your spending and get personalized action steps.",
            },
            {
              icon: ShieldCheck,
              title: "Smart Flagging",
              desc: "AI reviews each expense and flags unnecessary purchases with a clear explanation why.",
            },
          ].map((f) => (
            <div key={f.title} className="p-5 rounded-xl border bg-card">
              <f.icon className="h-6 w-6 text-primary mb-3" />
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        Expense AI &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
}
