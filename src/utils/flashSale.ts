/**
 * Utility for managing Flash Sale schedule (always active so items can be added anytime)
 */

export interface FlashSaleTimeInfo {
  isActive: boolean;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
  scheduleNotice: string;
  nextFridayDateString: string;
}

export function getFlashSaleSchedule(overrideActiveFriday?: boolean): FlashSaleTimeInfo {
  return {
    isActive: true,
    hours: 12,
    minutes: 0,
    seconds: 0,
    label: 'Berakhir dalam',
    scheduleNotice: 'Setiap Hari',
    nextFridayDateString: 'Setiap Hari'
  };
}
