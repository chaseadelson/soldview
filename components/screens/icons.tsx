// Small stroke icons used by the Soldview screens.
type P = { size?: number };
const base = (size = 18) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
});

export const BackIcon = ({ size = 22 }: P) => <svg {...base(size)}><path d="m15 6-6 6 6 6" /></svg>;
export const ArrowIcon = ({ size }: P) => <svg {...base(size)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const PlusIcon = ({ size = 20 }: P) => <svg {...base(size)}><path d="M12 5v14M5 12h14" /></svg>;
export const CloseIcon = ({ size = 20 }: P) => <svg {...base(size)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const CheckIcon = ({ size = 16 }: P) => <svg {...base(size)} strokeWidth={2.2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const SparkIcon = ({ size = 16 }: P) => <svg {...base(size)} stroke="#C2562F"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>;
export const LockIcon = ({ size = 18 }: P) => <svg {...base(size)}><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>;
export const ChatIcon = ({ size }: P) => <svg {...base(size)}><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>;
export const PhoneIcon = ({ size }: P) => (
  <svg {...base(size)}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
);
export const ShareIcon = ({ size }: P) => <svg {...base(size)}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M16 6l-4-4-4 4M12 2v13" /></svg>;
