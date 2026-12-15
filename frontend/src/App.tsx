import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { DocumentsPage } from "./pages/DocumentsPage";
import { SchemasPage } from "./pages/SchemasPage";
import { WebhooksPage } from "./pages/WebhooksPage";
import { WorkspacePage } from "./pages/WorkspacePage";

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<WorkspacePage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/schemas" element={<SchemasPage />} />
              <Route path="/webhooks" element={<WebhooksPage />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
