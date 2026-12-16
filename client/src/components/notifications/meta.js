// Icône et couleur de chaque type de notification
import { AlarmClock, Ban, Bell, BellRing, CheckCircle2, PackageCheck, PackagePlus, PackageX, RefreshCw, Undo2, UserPlus } from 'lucide-react';

export function notifMeta(n) {
  switch (n.type) {
    case 'ORDER_CREATED': return [PackagePlus, 'info'];
    case 'ORDER_CANCELLED_BY_CLIENT': return [Undo2, 'warn'];
    case 'ORDER_CANCELLED_BY_ADMIN': return [Ban, 'danger'];
    case 'ORDER_PICKUP_REMINDER': return [AlarmClock, 'warn'];
    case 'STOCK_OUT': return [PackageX, 'danger'];
    case 'CLIENT_REGISTERED': return [UserPlus, 'info'];
    case 'TEST': return [BellRing, 'neutral'];
    case 'ORDER_STATUS_CHANGED':
      if (n.data?.status === 'PRETE') return [PackageCheck, 'success'];
      if (n.data?.status === 'CONFIRMEE' || n.data?.status === 'RECUPEREE') return [CheckCircle2, 'success'];
      return [RefreshCw, 'info'];
    default: return [Bell, 'neutral'];
  }
}
