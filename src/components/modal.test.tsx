// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {Modal} from "./modal";

describe("Modal",()=>{
  beforeEach(()=>vi.restoreAllMocks());
  afterEach(cleanup);
  it("labels the dialog and focuses its close button",async()=>{render(<Modal open title="Add stock" eyebrow="Stock details" onClose={()=>{}}><input aria-label="Name"/></Modal>);expect(screen.getByRole("dialog",{name:"Add stock"})).toHaveAttribute("aria-modal","true");await waitFor(()=>expect(screen.getByRole("button",{name:"Close Add stock"})).toHaveFocus());});
  it("closes with Escape and backdrop when clean",()=>{const close=vi.fn();render(<Modal open title="Stock" onClose={close}>Body</Modal>);fireEvent.keyDown(document,{key:"Escape"});fireEvent.mouseDown(document.querySelector(".modal-backdrop")!);expect(close).toHaveBeenCalledTimes(2);});
  it("asks before discarding dirty changes",()=>{const close=vi.fn();vi.spyOn(window,"confirm").mockReturnValue(false);render(<Modal open title="Stock" dirty onClose={close}>Body</Modal>);fireEvent.keyDown(document,{key:"Escape"});expect(window.confirm).toHaveBeenCalled();expect(close).not.toHaveBeenCalled();});
  it("restores focus after closing",()=>{const trigger=document.createElement("button");document.body.append(trigger);trigger.focus();const{rerender}=render(<Modal open title="Stock" onClose={()=>{}}>Body</Modal>);rerender(<Modal open={false} title="Stock" onClose={()=>{}}>Body</Modal>);expect(trigger).toHaveFocus();trigger.remove();});
});
