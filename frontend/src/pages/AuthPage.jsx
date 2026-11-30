import { Brand } from "@/components/clinflow/Brand";

export default function AuthPage({ children }) {
  return (
    <div className="flex min-h-screen bg-mist">
      <div className="hidden w-[42%] flex-col justify-between bg-navy p-10 text-white lg:flex">
        <Brand dark />
        <div>
          <h2 className="font-display text-3xl font-semibold leading-snug">Capture naturally. Validate carefully. Hand over with confidence.</h2>
          <p className="mt-4 text-sm text-white/70">Demo access: choose the role you want to explore.</p>
        </div>
        <p className="text-xs text-white/50">Synthetic demo data · not for real patient care</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-4">{children}</div>
    </div>
  );
}
