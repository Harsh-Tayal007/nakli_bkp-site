import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { ChevronRight, ChevronLeft, Check, Circle } from "lucide-react";
import { cn } from "./button";

// --- 0. HELPER: DYNAMIC RADIUS EXTRACTOR ---
function extractBorderRadius(className) {
  if (!className) return "12px"; 
  const arbitraryMatch = className.match(/rounded-\[([^\]]+)\]/);
  if (arbitraryMatch) return arbitraryMatch[1];
  
  if (className.includes("rounded-none")) return "0px";
  if (className.includes("rounded-sm")) return "0.125rem";
  if (className.includes("rounded-md")) return "0.375rem";
  if (className.includes("rounded-lg")) return "0.5rem";   
  if (className.includes("rounded-xl")) return "0.75rem";  
  if (className.includes("rounded-2xl")) return "1rem";    
  if (className.includes("rounded-3xl")) return "1.5rem";  
  if (className.includes("rounded-full")) return "9999px";
  if (className.includes("rounded")) return "0.25rem";     
  
  return "12px"; 
}

// --- 1. DRILL-DOWN CONTEXT ENGINE ---
const DrilldownContext = React.createContext(null);

function useDrilldown() {
  const ctx = React.useContext(DrilldownContext);
  if (!ctx) throw new Error("Component must be used within a DropdownMenu");
  return ctx;
}

// --- 2. DUAL-PHYSICS RIPPLE ENGINE ---
const MINIMUM_PRESS_MS = 300;

const useInternalRipple = ({ disabled = false, variant = "item" } = {}) => {
  const [pressed, setPressed] = React.useState(false);
  const surfaceRef = React.useRef(null);
  const rippleRef = React.useRef(null);
  const growAnimationRef = React.useRef(null);
  const isMounted = React.useRef(true);

  React.useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const startPressAnimation = (event) => {
    if (disabled || !surfaceRef.current || !rippleRef.current) return;
    
    const rect = surfaceRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    setPressed(true);
    growAnimationRef.current?.cancel();

    let clickX = rect.width / 2;
    let clickY = rect.height / 2;

    if (event && "clientX" in event) {
      clickX = event.clientX - rect.left;
      clickY = event.clientY - rect.top;
    }

    if (variant === "trigger") {
      // --- TRIGGER PHYSICS (Gentle, Area-based, True Geometric bounds) ---
      const maxDistance = Math.max(
        Math.hypot(clickX, clickY),
        Math.hypot(rect.width - clickX, clickY),
        Math.hypot(clickX, rect.height - clickY),
        Math.hypot(rect.width - clickX, rect.height - clickY)
      );

      const finalRadius = maxDistance / 0.65;
      const finalSize = finalRadius * 2;
      const initialScale = Math.min(10 / finalSize, 0.04);
      
      const surfaceArea = rect.width * rect.height;
      const areaDuration = Math.sqrt(surfaceArea) * 3;
      const duration = Math.min(Math.max(600, areaDuration), 1000);

      rippleRef.current.style.width = `${finalSize}px`;
      rippleRef.current.style.height = `${finalSize}px`;

      const left = clickX - finalRadius;
      const top = clickY - finalRadius;
      const centerLeft = (rect.width - finalSize) / 2;
      const centerTop = (rect.height - finalSize) / 2;

      growAnimationRef.current = rippleRef.current.animate([
          { transform: `translate(${left}px, ${top}px) scale(${initialScale})` },
          { transform: `translate(${centerLeft}px, ${centerTop}px) scale(1)` }
        ],
        { duration, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }
      );
    } else {
      // --- ITEM PHYSICS (Snappy, Explosive, Scale-Multiplier bounds) ---
      const maxDim = Math.max(rect.width, rect.height);
      const softEdgeSize = Math.max(0.35 * maxDim, 75);
      const initialSize = Math.max(2, Math.floor(maxDim * 0.2)); 
      const hypotenuse = Math.sqrt(rect.width ** 2 + rect.height ** 2);
      const maxRadius = hypotenuse + 10;
      const duration = Math.min(Math.max(400, hypotenuse * 1.5), 1000);
      const scale = (maxRadius + softEdgeSize) / initialSize;

      rippleRef.current.style.width = `${initialSize}px`;
      rippleRef.current.style.height = `${initialSize}px`;

      const startX = clickX - initialSize / 2;
      const startY = clickY - initialSize / 2;
      const endX = (rect.width - initialSize) / 2;
      const endY = (rect.height - initialSize) / 2;

      growAnimationRef.current = rippleRef.current.animate([
          { transform: `translate(${startX}px, ${startY}px) scale(1)` },
          { transform: `translate(${endX}px, ${endY}px) scale(${scale})` }
        ],
        { duration, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" }
      );
    }
  };

  const endPressAnimation = async () => {
    const animation = growAnimationRef.current;
    if (animation && typeof animation.currentTime === "number" && animation.currentTime < MINIMUM_PRESS_MS) {
      await new Promise((r) => setTimeout(r, MINIMUM_PRESS_MS - animation.currentTime));
    }
    if (isMounted.current) setPressed(false);
  };

  return {
    surfaceRef, rippleRef, pressed,
    events: {
      onPointerDown: (e) => { if (e.button === 0) startPressAnimation(e); },
      onPointerUp: endPressAnimation,
      onPointerLeave: endPressAnimation,
      onPointerCancel: endPressAnimation,
      onKeyDown: (e) => {
        if (e.key === "Enter" || e.key === " ") {
          startPressAnimation();
          setTimeout(endPressAnimation, MINIMUM_PRESS_MS);
        }
      },
    },
  };
};

const RippleLayer = ({ pressed, rippleRef, variant = "item" }) => (
  <div className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none z-0">
    <div className="absolute inset-0 bg-current opacity-0 transition-opacity duration-200 group-hover:opacity-[0.08] group-data-[highlighted]:opacity-[0.08]" />
    <div
      ref={rippleRef}
      className="absolute rounded-full opacity-0 bg-current"
      style={{
        background: variant === "trigger" 
            ? "radial-gradient(closest-side, currentColor 65%, transparent 100%)"
            : "radial-gradient(closest-side, currentColor max(calc(100% - 70px), 65%), transparent 100%)",
        transition: "opacity 375ms linear",
        opacity: pressed ? "0.12" : "0",
        transitionDuration: pressed ? "100ms" : "375ms",
        top: 0,
        left: 0,
      }}
    />
  </div>
);

// --- 3. SSR COMPATIBLE CINEMATIC STYLES ---
const M3Styles = () => (
  <style id="m3-dropdown-styles" dangerouslySetInnerHTML={{ __html: `
    @media (prefers-reduced-motion: no-preference) {
      @keyframes m3-sweep-down { 0% { clip-path: inset(0 0 100% 0 round var(--m3-menu-radius, 12px)); } 100% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); } }
      @keyframes m3-sweep-up { 0% { clip-path: inset(100% 0 0 0 round var(--m3-menu-radius, 12px)); } 100% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); } }
      @keyframes m3-sweep-right { 0% { clip-path: inset(0 100% 0 0 round var(--m3-menu-radius, 12px)); } 100% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); } }
      @keyframes m3-sweep-left { 0% { clip-path: inset(0 0 0 100% round var(--m3-menu-radius, 12px)); } 100% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); } }
      
      @keyframes m3-sweep-out-up { 0% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); opacity: 1; } 100% { clip-path: inset(0 0 100% 0 round var(--m3-menu-radius, 12px)); opacity: 0; } }
      @keyframes m3-sweep-out-down { 0% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); opacity: 1; } 100% { clip-path: inset(100% 0 0 0 round var(--m3-menu-radius, 12px)); opacity: 0; } }
      @keyframes m3-sweep-out-left { 0% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); opacity: 1; } 100% { clip-path: inset(0 100% 0 0 round var(--m3-menu-radius, 12px)); opacity: 0; } }
      @keyframes m3-sweep-out-right { 0% { clip-path: inset(0 0 0 0 round var(--m3-menu-radius, 12px)); opacity: 1; } 100% { clip-path: inset(0 0 0 100% round var(--m3-menu-radius, 12px)); opacity: 0; } }

      @keyframes m3-item-cinematic { 
        0% { opacity: 0; transform: translateY(8px) scale(0.98); } 
        100% { opacity: 1; transform: translateY(0) scale(1); } 
      }
      @keyframes m3-item-exit { 
        0% { opacity: 1; transform: translateY(0) scale(1); } 
        100% { opacity: 0; transform: translateY(4px) scale(0.95); } 
      }

      .m3-content[data-state="open"] { opacity: 1; }
      .m3-content[data-state="closed"] { opacity: 0; transition: opacity 200ms linear; }

      .m3-content[data-state="open"][data-side="bottom"] { animation: m3-sweep-down 400ms cubic-bezier(0.1, 0.8, 0.2, 1) forwards; }
      .m3-content[data-state="open"][data-side="top"] { animation: m3-sweep-up 400ms cubic-bezier(0.1, 0.8, 0.2, 1) forwards; }
      .m3-content[data-state="open"][data-side="right"] { animation: m3-sweep-right 400ms cubic-bezier(0.1, 0.8, 0.2, 1) forwards; }
      .m3-content[data-state="open"][data-side="left"] { animation: m3-sweep-left 400ms cubic-bezier(0.1, 0.8, 0.2, 1) forwards; }

      .m3-content[data-state="closed"][data-side="bottom"] { animation: m3-sweep-out-up 300ms cubic-bezier(0.4, 0, 1, 1) forwards; }
      .m3-content[data-state="closed"][data-side="top"] { animation: m3-sweep-out-down 300ms cubic-bezier(0.4, 0, 1, 1) forwards; }
      .m3-content[data-state="closed"][data-side="right"] { animation: m3-sweep-out-left 300ms cubic-bezier(0.4, 0, 1, 1) forwards; }
      .m3-content[data-state="closed"][data-side="left"] { animation: m3-sweep-out-right 300ms cubic-bezier(0.4, 0, 1, 1) forwards; }
      
      .m3-content[data-state="open"] .m3-item-enter { opacity: 0; animation: m3-item-cinematic 350ms cubic-bezier(0.1, 0.8, 0.2, 1) forwards; animation-delay: calc(var(--m3-stagger, 0) * 30ms + 40ms); }
      .m3-content[data-state="closed"] .m3-item-enter { animation: m3-item-exit 200ms cubic-bezier(0.4, 0, 1, 1) forwards; }
    }
  `}} />
);

// --- 4. EXPORTED COMPONENTS ---

const DropdownMenu = ({ onOpenChange, ...props }) => {
  const [history, setHistory] = React.useState(["main"]);
  const activePage = history[history.length - 1] || "main";
  const [menuHeight, setMenuHeight] = React.useState(null);

  const navigate = React.useCallback((page) => {
    setHistory((prev) => {
      if (prev[prev.length - 1] === page) return prev; 
      return [...prev, page].slice(-10);
    });
  }, []);

  const goBack = React.useCallback(() => {
    setHistory((prev) => {
      if (prev.length <= 1) return prev;
      return prev.slice(0, -1);
    });
  }, []);

  const handleOpenChange = (open) => {
    if (open) {
      setHistory(["main"]);
      setMenuHeight(null);
    }
    onOpenChange?.(open);
  };

  return (
    <DrilldownContext.Provider value={{ activePage, history, navigate, goBack, menuHeight, setMenuHeight }}>
      <DropdownMenuPrimitive.Root onOpenChange={handleOpenChange} {...props} />
    </DrilldownContext.Provider>
  );
};

const DropdownMenuTrigger = React.forwardRef(({ children, className, asChild = false, ...props }, ref) => {
  const { surfaceRef, rippleRef, pressed, events } = useInternalRipple({ variant: "trigger" });

  if (asChild && React.isValidElement(children)) {
    return (
      <DropdownMenuPrimitive.Trigger
        ref={ref}
        asChild
        className={cn("group relative overflow-hidden outline-none", className)}
        {...events}
        {...props}
      >
        {React.cloneElement(children, {
          children: (
            <>
              <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="trigger" />
              <span ref={surfaceRef} className="absolute inset-0 z-0" />
              <div className="relative z-10 flex w-full h-full items-center justify-center gap-[inherit] pointer-events-none">
                {children.props.children}
              </div>
            </>
          ),
        })}
      </DropdownMenuPrimitive.Trigger>
    );
  }

  return (
    <DropdownMenuPrimitive.Trigger ref={ref} asChild {...props}>
      <button className={cn("group relative overflow-hidden outline-none flex items-center justify-center rounded-xl transition-all", className)} {...events}>
        <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="trigger" />
        <span ref={surfaceRef} className="absolute inset-0 z-0" />
        <div className="relative z-10 flex w-full h-full items-center justify-center gap-[inherit] pointer-events-none">
          {children}
        </div>
      </button>
    </DropdownMenuPrimitive.Trigger>
  );
});
DropdownMenuTrigger.displayName = "DropdownMenuTrigger";

const DropdownMenuContent = React.forwardRef(({ className, sideOffset = 8, children, ...props }, ref) => {
  const ctx = React.useContext(DrilldownContext);
  
  const staggeredChildren = React.Children.map(children, (child, index) => {
    if (React.isValidElement(child)) return React.cloneElement(child, { style: { ...child.props.style, "--m3-stagger": index } });
    return child;
  });

  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        style={{
          height: ctx?.menuHeight ? `${ctx.menuHeight}px` : "auto",
          transition: ctx?.menuHeight ? "height 350ms cubic-bezier(0.2, 0, 0, 1), opacity 200ms linear" : "opacity 200ms linear",
          "--m3-menu-radius": extractBorderRadius(className),
          ...props.style,
        }}
        className={cn(
          "m3-content z-[99999] rounded-xl bg-popover/95 backdrop-blur-xl text-popover-foreground shadow-[0px_8px_32px_rgba(0,0,0,0.12)] border border-border/20 outline-none overflow-hidden relative py-0",
          "origin-[var(--radix-dropdown-menu-content-transform-origin)]",
          className
        )}
        {...props}
      >
        <M3Styles />
        {staggeredChildren}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
});
DropdownMenuContent.displayName = "DropdownMenuContent";

const DropdownMenuItem = React.forwardRef(({ className, inset, children, delayDuration = 250, enterAnimation = true, asChild = false, ...props }, ref) => {
  const { surfaceRef, rippleRef, pressed, events } = useInternalRipple({ disabled: props.disabled, variant: "item" });

  const handleSelect = (e) => {
    const isKeyboard = e.detail?.originalEvent?.type === "keydown";
    if (delayDuration > 0 && !isKeyboard) {
      e.preventDefault();
      setTimeout(() => props.onSelect?.(e), delayDuration);
    } else {
      props.onSelect?.(e);
    }
  };

  const baseClassName = cn(
    "group relative flex cursor-pointer select-none items-stretch px-0 min-h-[48px] text-sm font-medium tracking-[0.01em] outline-none transition-colors", 
    "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 overflow-hidden rounded-none",
    enterAnimation && "m3-item-enter",
    className
  );

  if (asChild && React.isValidElement(children)) {
    return (
      <DropdownMenuPrimitive.Item
        ref={ref}
        asChild
        className={baseClassName}
        {...events}
        {...props}
        onSelect={handleSelect}
      >
        {React.cloneElement(children, {
          children: (
            <div 
              ref={surfaceRef} 
              className={cn("relative flex flex-1 items-center px-4", inset && "pl-12")}
            >
              <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="item" />
              <span className="relative z-10 flex w-full items-center gap-3 pointer-events-none">
                {children.props.children}
              </span>
            </div>
          ),
        })}
      </DropdownMenuPrimitive.Item>
    );
  }

  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      className={baseClassName}
      {...events}
      {...props}
      onSelect={handleSelect}
    >
      <div 
        ref={surfaceRef}
        className={cn("relative flex flex-1 items-center px-4", inset && "pl-12")}
      >
        <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="item" />
        <span className="relative z-10 flex w-full items-center gap-3 pointer-events-none">{children}</span>
      </div>
    </DropdownMenuPrimitive.Item>
  );
});
DropdownMenuItem.displayName = "DropdownMenuItem";

const DropdownMenuCheckboxItem = React.forwardRef(({ className, children, checked, delayDuration = 250, enterAnimation = true, ...props }, ref) => {
  const { surfaceRef, rippleRef, pressed, events } = useInternalRipple({ disabled: props.disabled, variant: "item" });
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      className={cn(
        "group relative flex cursor-pointer select-none items-stretch px-0 min-h-[48px] text-sm font-medium tracking-[0.01em] outline-none transition-colors",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 overflow-hidden rounded-none",
        enterAnimation && "m3-item-enter",
        className
      )}
      checked={checked}
      {...events}
      {...props}
      onSelect={(e) => {
        const isKeyboard = e.detail?.originalEvent?.type === "keydown";
        if (delayDuration > 0 && !isKeyboard) {
          e.preventDefault();
          setTimeout(() => props.onSelect?.(e), delayDuration);
        } else props.onSelect?.(e);
      }}
    >
      <div ref={surfaceRef} className="relative flex flex-1 items-center px-4">
        <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="item" />
        <span className="relative z-10 flex w-full items-center gap-3 pointer-events-none">
          <span className="flex h-5 w-5 items-center justify-center">
            <DropdownMenuPrimitive.ItemIndicator>
              <Check className="h-4 w-4" />
            </DropdownMenuPrimitive.ItemIndicator>
          </span>
          {children}
        </span>
      </div>
    </DropdownMenuPrimitive.CheckboxItem>
  );
});
DropdownMenuCheckboxItem.displayName = "DropdownMenuCheckboxItem";

const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

const DropdownMenuRadioItem = React.forwardRef(({ className, children, delayDuration = 250, enterAnimation = true, ...props }, ref) => {
  const { surfaceRef, rippleRef, pressed, events } = useInternalRipple({ disabled: props.disabled, variant: "item" });
  return (
    <DropdownMenuPrimitive.RadioItem
      ref={ref}
      className={cn(
        "group relative flex cursor-pointer select-none items-stretch px-0 min-h-[48px] text-sm font-medium tracking-[0.01em] outline-none transition-colors",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 overflow-hidden rounded-none",
        enterAnimation && "m3-item-enter",
        className
      )}
      {...events}
      {...props}
      onSelect={(e) => {
        const isKeyboard = e.detail?.originalEvent?.type === "keydown";
        if (delayDuration > 0 && !isKeyboard) {
          e.preventDefault();
          setTimeout(() => props.onSelect?.(e), delayDuration);
        } else props.onSelect?.(e);
      }}
    >
      <div ref={surfaceRef} className="relative flex flex-1 items-center px-4">
        <RippleLayer rippleRef={rippleRef} pressed={pressed} variant="item" />
        <span className="relative z-10 flex w-full items-center gap-3 pointer-events-none">
          <span className="flex h-5 w-5 items-center justify-center">
            <DropdownMenuPrimitive.ItemIndicator>
              <Circle className="h-2.5 w-2.5 fill-current" />
            </DropdownMenuPrimitive.ItemIndicator>
          </span>
          {children}
        </span>
      </div>
    </DropdownMenuPrimitive.RadioItem>
  );
});
DropdownMenuRadioItem.displayName = "DropdownMenuRadioItem";

const DropdownMenuSeparator = React.forwardRef(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Separator 
      ref={ref} 
      className={cn(
          "h-[1px] w-full m3-item-enter my-0",
          "bg-gradient-to-r from-transparent via-border to-transparent opacity-80 my-0.5",
          className
      )} 
      {...props} 
  />
));
DropdownMenuSeparator.displayName = "DropdownMenuSeparator";

const DropdownMenuLabel = React.forwardRef(({ className, inset, ...props }, ref) => (
  <DropdownMenuPrimitive.Label ref={ref} className={cn("px-5 py-4 text-[10px] font-black tracking-[0.15em] text-primary/80 uppercase m3-item-enter", inset && "pl-12", className)} {...props} />
));
DropdownMenuLabel.displayName = "DropdownMenuLabel";

const DropdownMenuInternalBack = () => {
  const ctx = useDrilldown();
  return (
    <DropdownMenuItem delayDuration={0} onSelect={(e) => { e.preventDefault(); ctx.goBack(); }} enterAnimation={false} style={{ "--m3-stagger": 0 }}>
      <ChevronLeft className="w-5 h-5 text-foreground" />
      <span>Back</span>
    </DropdownMenuItem>
  );
};

const DropdownMenuPage = React.forwardRef(({ id, children, className, ...props }, ref) => {
  const ctx = useDrilldown();
  const { activePage, history, setMenuHeight } = ctx;
  const isActive = activePage === id;
  const isLeft = history.includes(id) && !isActive;
  
  const [pageNode, setPageNode] = React.useState(null);

  React.useEffect(() => {
    if (isActive && pageNode && history.length > 1) {
      const observer = new ResizeObserver((entries) => {
        if (!entries || entries.length === 0) return;
        const entry = entries[0];
        const measuredHeight = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
        requestAnimationFrame(() => {
          setMenuHeight(measuredHeight);
        });
      });
      observer.observe(pageNode);
      return () => observer.disconnect();
    } else if (isActive && history.length <= 1) {
      setMenuHeight(null);
    }
  }, [isActive, pageNode, history.length, setMenuHeight]);

  const staggeredChildren = React.Children.map(children, (child, index) => {
    if (React.isValidElement(child)) return React.cloneElement(child, { style: { ...child.props.style, "--m3-stagger": id === "main" ? index : index + 1 } });
    return child;
  });

  return (
    <div
      ref={(node) => { setPageNode(node); if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }}
      className={cn(
        "w-full absolute top-0 left-0 transition-all duration-[350ms] ease-[cubic-bezier(0.2,0,0,1)] py-0",
        isActive ? "translate-x-0 opacity-100 scale-100 pointer-events-auto" : 
        isLeft ? "-translate-x-[20%] opacity-0 scale-[0.98] pointer-events-none" : 
        "translate-x-[20%] opacity-0 scale-[0.98] pointer-events-none",
        className
      )}
      {...props}
    >
      {id !== "main" && <DropdownMenuInternalBack />}
      {staggeredChildren}
    </div>
  );
});
DropdownMenuPage.displayName = "DropdownMenuPage";

const DropdownMenuPageTrigger = React.forwardRef(({ targetId, children, ...props }, ref) => {
  const ctx = useDrilldown(); 
  return (
    <DropdownMenuItem
      ref={ref}
      delayDuration={0}
      onSelect={(e) => { e.preventDefault(); ctx.navigate(targetId); }}
      {...props}
    >
      {children}
      <ChevronRight className="ml-auto w-4 h-4 text-muted-foreground opacity-70" />
    </DropdownMenuItem>
  );
});
DropdownMenuPageTrigger.displayName = "DropdownMenuPageTrigger";

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuPage,
  DropdownMenuPageTrigger
};
