import TermsContent from '@/components/legal/TermsContent';
import { APP_NAME } from '@/lib/appConstants';

// The text is in TermsContent, which PasscodeGate also shows before the passcode step on a new device.
export const metadata = { title: `Terms of Service | ${APP_NAME}` };

export default function TermsPage() {
  return <TermsContent />;
}
