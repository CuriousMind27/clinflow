const LOGO = "https://customer-assets-lqy194kg.emergentagent.net/job_clinflow-handover--6wzw6khg/artifacts/f715702866105d85_image.webp";

// The uploaded artwork has wide margins, so it is cropped to the mark and wordmark.
export const Brand = ({ dark = false }) => (
  <div className={dark ? "w-fit self-start rounded-xl bg-white px-2 py-1.5" : "inline-block"} data-testid="brand-logo">
    <div className="relative h-[42px] w-[176px] overflow-hidden">
      <img src={LOGO} alt="ClinFlow. Bridging patient conversations and clinical decisions." className="absolute max-w-none" style={{ width: 216, left: -20, top: -15 }} />
    </div>
  </div>
);
