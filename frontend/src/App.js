import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { MeProvider } from "@/lib/me";
import SignIn from "@/pages/SignIn";
import AppShell from "@/components/clinflow/AppShell";
import { RoleGate, RoleHome } from "@/components/clinflow/RoleGate";
import Landing from "@/pages/Landing";

import Reception from "@/pages/Reception";
import NurseDashboard from "@/pages/NurseDashboard";
import VoiceWorkspace from "@/pages/VoiceWorkspace";
import Validation from "@/pages/Validation";
import DoctorDashboard from "@/pages/DoctorDashboard";
import PrintHandover from "@/pages/PrintHandover";

const NURSE = ["nurse"];

const PrintGate = () => <RoleGate roles={["nurse", "doctor"]}><PrintHandover /></RoleGate>;

function App() {
  return (
    <BrowserRouter>
      <MeProvider>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/app" element={<AppShell />}>
            <Route index element={<RoleHome />} />
            <Route path="reception" element={<RoleGate roles={["receptionist", "nurse"]}><Reception /></RoleGate>} />
            <Route path="nurse" element={<RoleGate roles={NURSE}><NurseDashboard /></RoleGate>} />
            <Route path="nurse/encounter/:id" element={<RoleGate roles={NURSE}><VoiceWorkspace /></RoleGate>} />
            <Route path="nurse/validate/:id" element={<RoleGate roles={NURSE}><Validation /></RoleGate>} />
            <Route path="doctor" element={<RoleGate roles={["doctor"]}><DoctorDashboard /></RoleGate>} />
          </Route>
          <Route path="/print/handover/:id" element={<PrintGate />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </MeProvider>
    </BrowserRouter>
  );
}

export default App;
