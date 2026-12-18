"use client";
import { useEffect, type RefObject } from "react";

export function MotionHeading({ lines, hero = false }: { lines: string[]; hero?: boolean }) {
  let word = 0;
  const Tag = hero ? "h1" : "h2";
  return <Tag className={`kl-motion-heading${hero ? " kl-motion-hero" : ""}`} aria-label={lines.join(" ")}>
    {lines.map((line,i)=><span className="kl-motion-line" aria-hidden="true" key={line}>{line.split(" ").map(text=><span className="kl-motion-word" key={`${i}-${word}`} style={{"--word-index":word++} as React.CSSProperties}>{text}{" "}</span>)}</span>)}
  </Tag>;
}

export function useLandingMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element=root.current;
    if(!element) return;
    const desktopMotion = window.matchMedia("(min-width: 701px) and (prefers-reduced-motion: no-preference)");
    const clamp=(n:number)=>Math.max(0,Math.min(1,n));
    const heads=[...element.querySelectorAll<HTMLElement>(".kl-motion-heading:not(.kl-motion-hero)")];
    const cards=[...element.querySelectorAll<HTMLElement>(".kl-feature")];
    const demo=element.querySelector<HTMLElement>(".kl-demo-window");
    const story=element.querySelector<HTMLElement>(".kl-story");
    const orbit=element.querySelector<HTMLElement>(".kl-orbit-track");
    const hero=element.querySelector<HTMLElement>(".kl-hero");
    const orbitSection=element.querySelector<HTMLElement>(".kl-orbit-section");
    const closing=element.querySelector<HTMLElement>(".kl-closing");
    const stages=[...element.querySelectorAll<HTMLElement>(".kl-scene-stage")];
    let frame=0;
    const progress=(node:HTMLElement)=> {const r=node.getBoundingClientRect();return clamp(-r.top/Math.max(1,r.height-innerHeight));};
    const update=()=>{
      frame=0;
      stages.forEach((stage,index)=>{
        const next=stages[index+1];
        const covered=next?clamp(1-next.getBoundingClientRect().top/innerHeight):0;
        stage.style.setProperty("--scene-covered",String(covered));
      });
      const nav=clamp(scrollY/Math.max(250,innerHeight*.55));
      element.style.setProperty("--nav-width",`${Math.max(820,Math.min(1060,innerWidth-80))*(1-nav)+820*nav}px`);
      element.style.setProperty("--nav-top",`${52-34*nav}px`);
      element.style.setProperty("--nav-radius",`${16+40*nav}px`);
      if(hero){
        const r=hero.getBoundingClientRect();
        element.style.setProperty("--hero-exit",String(clamp(-r.top/(innerHeight*.85))));
        hero.style.setProperty("--hero-scroll",String(clamp(-r.top/innerHeight)));
      }
      if(story){const r=story.getBoundingClientRect();story.style.setProperty("--curtain",String(clamp((innerHeight-r.top)/(innerHeight*.85))));story.style.setProperty("--story-words",String(clamp((innerHeight*.85-r.top)/(innerHeight*.5))));story.style.setProperty("--story-content-opacity",String(clamp((innerHeight*.8-r.top)/(innerHeight*.4))));story.style.setProperty("--story-progress",String(clamp(-r.top/Math.max(1,r.height-innerHeight))));}
      heads.forEach(head=>{if(head.closest('.kl-story'))return;const r=head.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight*1.2)return;head.style.setProperty("--heading-progress",String(clamp((innerHeight*.97-r.top)/(innerHeight*.4))));});
      cards.forEach((card,i)=>{const r=card.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight*1.3)return;card.style.setProperty("--card-progress",String(clamp((innerHeight-r.top)/(innerHeight*.45)-i*.05)));});
      if(orbit){const r=orbit.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)orbit.style.setProperty("--globe-progress",String(progress(orbit.closest<HTMLElement>(".kl-scene-stage") || orbit)));}
      if(orbitSection){const r=orbitSection.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)orbitSection.style.setProperty("--orbit-turn",`${(innerHeight-r.top)*.025}deg`);}
      if(demo){const r=demo.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight*1.2)demo.style.setProperty("--demo-progress",String(clamp((innerHeight-r.top)/(innerHeight*.65))));}
      if(closing){const r=closing.getBoundingClientRect();closing.style.setProperty("--closing-progress",String(clamp((innerHeight-r.top)/(innerHeight*.85))));}
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    const hoverCleanups = cards.map(card => {
      const move = (event: PointerEvent) => {
        if (!desktopMotion.matches || event.pointerType !== "mouse") return;
        const r = card.getBoundingClientRect();
        const x = (event.clientX-r.left)/r.width-.5;
        const y = (event.clientY-r.top)/r.height-.5;
        card.style.setProperty("--tilt-x", `${-y*5}deg`);
        card.style.setProperty("--tilt-y", `${x*5}deg`);
        card.style.setProperty("--art-x", `${x*12}px`);
        card.style.setProperty("--art-y", `${y*12}px`);
      };
      const leave = () => ["--tilt-x","--tilt-y","--art-x","--art-y"].forEach(key=>card.style.removeProperty(key));
      card.addEventListener("pointermove",move); card.addEventListener("pointerleave",leave);
      return () => {card.removeEventListener("pointermove",move);card.removeEventListener("pointerleave",leave);};
    });
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
    const syncMotion = () => {
      stop();
      if (desktopMotion.matches) {
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        update();
        return;
      }
      const reset = (node: HTMLElement | null, ...names: string[]) => {
        for (const name of names) node?.style.removeProperty(name);
      };
      reset(element, "--nav-width", "--nav-top", "--nav-radius", "--hero-exit");
      reset(hero, "--hero-scroll");
      reset(story, "--curtain", "--story-words", "--story-content-opacity", "--story-progress");
      reset(orbit, "--globe-progress");
      reset(orbitSection, "--orbit-turn");
      reset(demo, "--demo-progress");
      reset(closing, "--closing-progress");
      for (const stage of stages) reset(stage, "--scene-covered");
      for (const head of heads) reset(head, "--heading-progress");
      for (const card of cards) reset(card, "--card-progress", "--tilt-x", "--tilt-y", "--art-x", "--art-y");
    };
    desktopMotion.addEventListener("change", syncMotion);
    syncMotion();
    return () => {
      hoverCleanups.forEach(cleanup => cleanup());
      desktopMotion.removeEventListener("change", syncMotion);
      stop();
    };
  },[root]);
}
