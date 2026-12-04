import React from 'react';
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
        className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#25D366] flex items-center justify-center cursor-pointer shadow-xl hover:scale-105 active:scale-95 transition-all"
      >
        <img
          src="/assets/aistudio/image_eb1cb943.png"
          alt="WhatsApp KomplekMart"
          className="w-full h-full object-cover scale-125 select-none pointer-events-none"
        />
      </a>
    </div>
  );
}
