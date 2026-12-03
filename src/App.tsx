import { useEffect, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sileo";
import { listen } from "@tauri-apps/api/event";
import { Loader2 } from "lucide-react";
import { notify } from "./utils/sileo";
import { MainLayout } from "./components/layout";
import Login from "./pages/Login";

// Code-splitting por ruta: Vendedor nunca carga Recharts, XLSX, jsPDF ni JsBarcode
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const Productos = lazy(() => import("./pages/admin/Productos"));
const Ventas = lazy(() => import("./pages/admin/Ventas"));
const Devoluciones = lazy(() => import("./pages/admin/Devoluciones"));
const ImportarProductos = lazy(() => import("./pages/admin/ImportarProductos"));
const Reportes = lazy(() => import("./pages/admin/Reportes"));
const BaseDatos = lazy(() => import("./pages/admin/BaseDatos"));
const Etiquetas = lazy(() => import("./pages/admin/Etiquetas"));
const Gestion = lazy(() => import("./pages/admin/GestionPage"));
const Pedidos = lazy(() => import("./pages/admin/Pedidos"));
const Configuracion = lazy(() => import("./pages/admin/Configuracion"));

const VendedorDashboard = lazy(() => import("./pages/vendedor/Dashboard"));
const CorteCaja = lazy(() => import("./pages/vendedor/CorteCaja"));

function PageLoader() {
  return (
    <div className="flex-1 h-full flex items-center justify-center p-8 text-slate-400">
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
        <span>Cargando módulo...</span>
      </div>
    </div>
  );
}

function App() {
  // Listener global para notificar silenciosamente el resultado del upload a R2
  useEffect(() => {
    const unlistenOk = listen<string>("r2-upload-ok", (event) => {
      const tipo = event.payload;
      notify.success({
        title: "Nube sincronizada",
        description: `Respaldo (${tipo}) subido a R2 correctamente.`,
        duration: 5000,
      });
    });

    const unlistenErr = listen<string>("r2-upload-error", (event) => {
      notify.error({
        title: "Error en nube",
        description: `No se pudo subir el respaldo a R2: ${event.payload}`,
        duration: 12000,
      });
    });

    return () => {
      unlistenOk.then((f) => f());
      unlistenErr.then((f) => f());
    };
  }, []);

  return (
    <BrowserRouter>
      <Toaster
        theme="dark"
        position="top-center"
        offset={{ top: 18 }}
        options={{
          fill: "#14141E",
          styles: {
            description:
              "!text-slate-300 !text-xs sm:!text-sm !text-center !w-full !block !leading-relaxed",
          },
        }}
      />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Login as default route */}
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />

          {/* Admin Routes */}
          <Route path="/admin" element={<MainLayout userType="admin" />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="productos" element={<Productos />} />
            <Route path="devoluciones" element={<Devoluciones />} />
            <Route path="importar-productos" element={<ImportarProductos />} />
            <Route path="reportes" element={<Reportes />} />
            <Route path="ventas" element={<Ventas />} />
            <Route path="base-datos" element={<BaseDatos />} />
            <Route path="etiquetas" element={<Etiquetas />} />
            <Route path="gestion" element={<Gestion />} />
            <Route path="pedidos" element={<Pedidos />} />
            <Route path="configuracion" element={<Configuracion />} />
          </Route>

          {/* Vendedor Routes */}
          <Route path="/vendedor" element={<MainLayout userType="vendedor" />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<VendedorDashboard />} />
            <Route path="corte-caja" element={<CorteCaja />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
