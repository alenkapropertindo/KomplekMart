import React from 'react';
import { MessageCircle } from 'lucide-react';
import { UserProfile } from '../types';

interface FloatingChatProps {
  user: UserProfile | null;
}

const WHATSAPP_NUMBER = '6282371068831'; // 082371068831

export default function FloatingChat({ user }: FloatingChatProps) {
  const greetingText = user
    ? `Halo Admin KomplekMart, saya ${user.name} (${user.address || user.phone}) ingin bertanya.`
    : 'Halo Admin KomplekMart, saya ingin bertanya seputar belanja.';

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(greetingText)}`;

  return (
    <div
      id="floating_chat_container"
      className="fixed bottom-24 right-6 z-40 flex flex-col items-end"
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat WhatsApp Layanan KomplekMart"
        title="Chat langsung via WhatsApp (082371068831)"
        className="w-13 h-13 sm:w-14 sm:h-14 bg-[#25D366] hover:bg-[#1ebe5d] text-white rounded-full flex items-center justify-center cursor-pointer relative shadow-xl active:scale-95 transition-all"
      >
        <MessageCircle className="w-6 h-6 stroke-[2.3]" />
        <span className="absolute -top-2 -right-1 bg-[#25D366] text-white text-[9px] font-black px-2 py-0.5 rounded-full border-2 border-white shadow-sm">
          WA
        </span>
      </a>
    </div>
  );
}
