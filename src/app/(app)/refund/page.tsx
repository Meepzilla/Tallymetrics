import RefundContent from '@/components/legal/RefundContent';
import { APP_NAME } from '@/lib/appConstants';

// The text is in RefundContent, which PasscodeGate also shows before the passcode step on a new device.
export const metadata = { title: `Refund and Cancellation Policy | ${APP_NAME}` };

export default function RefundPage() {
  return <RefundContent />;
}
