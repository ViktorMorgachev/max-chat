const time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });

export const formatTime = (timestamp: number) => time.format(timestamp);
export const formatDay = (timestamp: number) => day.format(timestamp);
