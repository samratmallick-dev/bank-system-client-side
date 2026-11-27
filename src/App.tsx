import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { FeedbackProvider } from "@/contexts/FeedbackContext";
import { RealtimeToasts } from "@/components/ui/RealtimeToasts";
import { AppRoutes } from "@/routes/AppRoutes";

const App = () => (
  <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <FeedbackProvider>
          <SocketProvider>
            <RealtimeToasts />
            <AppRoutes />
          </SocketProvider>
        </FeedbackProvider>
      </AuthProvider>
    </BrowserRouter>
  </ThemeProvider>
);

export default App;
