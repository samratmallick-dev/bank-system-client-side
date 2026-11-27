import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { FeedbackProvider } from "@/contexts/FeedbackContext";
import { RealtimeToasts } from "@/components/ui/RealtimeToasts";
import { AppRoutes } from "@/routes/AppRoutes";

const App = () => (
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
);

export default App;
