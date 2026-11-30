import { Navigate } from "react-router-dom";
import { useMe, ROLE_HOME } from "@/lib/me";

export const RoleHome = () => {
  const { me } = useMe();
  if (!me) return <Navigate to="/sign-in" replace />;
  return <Navigate to={ROLE_HOME[me.role]} replace />;
};

export const RoleGate = ({ roles, children }) => {
  const { me } = useMe();
  if (!me) return <Navigate to="/sign-in" replace />;
  if (!roles.includes(me.role)) return <Navigate to={ROLE_HOME[me.role]} replace />;
  return children;
};
