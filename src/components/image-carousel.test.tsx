// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";import {cleanup,fireEvent,render,screen} from "@testing-library/react";import {afterEach,describe,expect,it,vi} from "vitest";import {ImageCarousel} from "./image-carousel";
const images=[{id:"1",url:"/one.jpg",alt:"One"},{id:"2",url:"/two.jpg",alt:"Two"}];describe("ImageCarousel",()=>{afterEach(cleanup);it("renders an empty state",()=>{render(<ImageCarousel images={[]}/>);expect(screen.getByText("No photos uploaded")).toBeInTheDocument();});it("moves with controls, keyboard and thumbnails",()=>{render(<ImageCarousel images={images}/>);fireEvent.click(screen.getByRole("button",{name:"Next image"}));expect(screen.getByRole("img",{name:"Two"})).toBeInTheDocument();fireEvent.keyDown(screen.getByRole("region",{name:"Product images"}),{key:"ArrowLeft"});expect(screen.getByRole("img",{name:"One"})).toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Show image 2"}));expect(screen.getByText("2 / 2")).toBeInTheDocument();});});

describe("photo-strip browsing", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("pages the thumbnail strip in both directions without changing the displayed photo", () => {
    const {container} = render(<ImageCarousel images={images}/>);
    const strip = container.querySelector(".carousel-thumbs") as HTMLDivElement;
    const scrollBy = vi.fn();
    Object.defineProperties(strip, {clientWidth:{value:240},scrollBy:{value:scrollBy}});
    fireEvent.click(screen.getByRole("button", {name:"Scroll to later photos"}));
    fireEvent.click(screen.getByRole("button", {name:"Scroll to earlier photos"}));
    expect(scrollBy.mock.calls).toEqual([[{left:204,behavior:"smooth"}],[{left:-204,behavior:"smooth"}]]);
    expect(screen.getByRole("img", {name:"One"})).toBeInTheDocument();
  });

  it("keeps keyboard-selected thumbnails visible by scrolling only the strip", () => {
    const {container} = render(<ImageCarousel images={images}/>);
    const strip = container.querySelector(".carousel-thumbs") as HTMLDivElement;
    const scrollTo = vi.fn();
    Object.defineProperties(strip, {clientWidth:{value:100},scrollTo:{value:scrollTo}});
    Object.defineProperties(strip.children[1], {offsetLeft:{value:120},offsetWidth:{value:76}});
    fireEvent.keyDown(screen.getByRole("region", {name:"Product images"}), {key:"ArrowRight"});
    expect(scrollTo).toHaveBeenCalledWith({left:96,behavior:"instant"});
    expect(screen.getByRole("img", {name:"Two"})).toBeInTheDocument();
  });

  it("leaves finger gestures free for scrolling and reorders only with an explicit action", () => {
    const onReorder = vi.fn();
    render(<ImageCarousel images={images} onReorder={onReorder}/>);
    const thumbnail = screen.getByRole("button", {name:"Show image 2"});
    const capture = vi.fn();
    Object.defineProperty(thumbnail, "setPointerCapture", {value:capture});
    fireEvent.pointerDown(thumbnail, {pointerType:"touch",pointerId:1});
    fireEvent.pointerMove(thumbnail, {pointerType:"touch",clientX:50});
    fireEvent.pointerUp(thumbnail, {pointerType:"touch",pointerId:1});
    expect(capture).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
    fireEvent.click(thumbnail);
    fireEvent.click(screen.getByRole("button", {name:"Move selected photo earlier"}));
    expect(onReorder).toHaveBeenCalledWith([images[1],images[0]]);
  });

  it("respects reduced-motion preferences for the strip arrows", () => {
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({matches:true}));
    const {container} = render(<ImageCarousel images={images}/>);
    const strip = container.querySelector(".carousel-thumbs") as HTMLDivElement;
    const scrollBy = vi.fn();
    Object.defineProperties(strip, {clientWidth:{value:200},scrollBy:{value:scrollBy}});
    fireEvent.click(screen.getByRole("button", {name:"Scroll to later photos"}));
    expect(scrollBy).toHaveBeenCalledWith({left:170,behavior:"instant"});
  });
});
