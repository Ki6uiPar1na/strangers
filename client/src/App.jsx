import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { SessionProvider } from './context/SessionContext';
import { AppLayout } from './components/Layout/AppLayout';
import { AdminDashboard } from './components/Admin/AdminDashboard';

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <Routes>
          <Route path="/admin/*" element={<AdminDashboard />} />
          <Route path="*" element={<AppLayout />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  );
}
