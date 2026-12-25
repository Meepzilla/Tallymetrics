import PrivacyContent from '@/components/legal/PrivacyContent';
import { APP_NAME } from '@/lib/appConstants';

// The text is in PrivacyContent, which PasscodeGate also shows before the passcode step on a new device.
export const metadata = { title: `Privacy Notice | ${APP_NAME}` };

export default function PrivacyPage() {
  return <PrivacyContent />;
}
