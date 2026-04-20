import { redirect } from 'next/navigation';

export default function RootPage() {
    // Rely on middleware for the real redirect logic based on session.
    // If we land here, it means middleware fallback. Defaulting to login.
    redirect('/login');
}
