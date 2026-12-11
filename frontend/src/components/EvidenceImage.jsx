import { useRef } from "react";
import { Maximize2, X } from "lucide-react";

export default function EvidenceImage({ src, alt }) {
    const dialog = useRef(null);
    return <>
        <button type="button" className="photo-button" aria-label={`Enlarge ${alt}`}
            onClick={() => dialog.current.showModal()}>
            <img src={src} alt={alt} className="inspection-photo" />
            <Maximize2 size={15} />
        </button>
        <dialog ref={dialog} className="photo-dialog" aria-label={alt}
            onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
            <button type="button" aria-label="Close image" onClick={() => dialog.current.close()}><X size={20} /></button>
            <img src={src} alt={alt} />
        </dialog>
    </>;
}
