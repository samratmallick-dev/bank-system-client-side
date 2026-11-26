import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { FeedbackProvider } from "@/contexts/FeedbackContext";
import { AppRoutes } from "@/routes/AppRoutes";

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <FeedbackProvider>
        <SocketProvider>
          <AppRoutes />
        </SocketProvider>
      </FeedbackProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
