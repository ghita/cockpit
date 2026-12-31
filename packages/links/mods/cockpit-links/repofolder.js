// The folder chooser shared by the two graphical Start Work forms.
import { div } from "gpui-kit";
import { h_flex, v_flex, InputState } from "gpui-base";
import * as hub from "./hub.js";
import { TEXT, RADIUS, Button, Icon, Spinner, TextField } from "./ui.js";

export class RepoFolder {
  open(cx) {
    this.active = true;
    this.value = null;
    this.path = InputState.new({ placeholder: "Absolute folder path", value: "" });
    this.path.on("change", (_e, cx) => cx?.notify?.());
    this.path.on("submit", (_e, cx) => this.read(cx, this.path.value()));
    this.read(cx);
    cx.timer.after(0, () => { if (this.active) this.path.focus(); });
  }

  close() {
    this.active = false;
  }

  read(cx, path) {
    const request = (this.request = {});
    this.loading = true;
    this.error = null;
    cx.spawn(async (cx) => {
      let value;
      try {
        value = await hub.fetchDetails("start_work", { browse: path === undefined ? {} : { path } });
      } catch (e) {
        value = { error: String(e?.message ?? e) };
      }
      if (!this.active || this.request !== request) return;
      this.loading = false;
      if (value?.error) this.error = value.error;
      else {
        this.value = value;
        this.path.set_value(value.path);
      }
      cx.notify();
    });
    cx.notify();
  }

  render(k, pick, cancel) {
    const value = this.value;
    const canChoose = value?.checkout && !this.loading && !this.error && this.path.value() === value.path;
    return v_flex()
      .id("start-repo-browser")
      .gap(10)
      .p(14)
      .rounded(RADIUS.md)
      .border_1()
      .border_color(k.border)
      .bg(k.popover)
      .on_key_down((e, cx) => {
        if (e.key !== "escape" && e.keystroke !== "escape") return;
        cancel(cx);
        cx.stop_propagation();
      })
      .child(div().text_size(TEXT.lg).font_semibold().text_color(k.foreground).child("Choose a repo folder"))
      .child(h_flex().gap(8).items_center()
        .child(Button("repo-folder-parent", { label: "Up", icon: "arrow-up", variant: "outline", disabled: this.loading || !value?.parent, onClick: (_e, cx) => this.read(cx, value.parent) }))
        .child(div().flex_1().min_w(0).child(TextField(this.path)))
        .child(Button("repo-folder-go", { label: "Go", variant: "outline", onClick: (_e, cx) => this.read(cx, this.path.value()) })))
      .when(Boolean(this.error || value?.notice), (e) => e.child(div().text_size(TEXT.sm).text_color(this.error ? k.destructive : k.mutedFg).child(this.error || value.notice)))
      .child(v_flex().id("repo-folder-list").max_h(200).overflow_y_scrollbar().gap(3)
        .when(this.loading, (e) => e.child(Spinner({ size: 14, color: k.mutedFg })))
        .when(!this.loading && value?.folders.length === 0, (e) => e.child(div().text_size(TEXT.sm).text_color(k.dim).child("No subfolders")))
        .when(!this.loading, (e) => e.children((value?.folders ?? []).map(({ name, path }) =>
          div().id(`repo-folder:${path}`).flex().items_center().gap(8).p(6).rounded(RADIUS.sm).cursor_pointer().hover((s) => s.bg(k.muted))
            .on_click((_e, cx) => this.read(cx, path)).child(Icon("folder", { size: 14, color: k.dim }))
            .child(div().truncate().text_size(TEXT.sm).text_color(k.foreground).child(name)),
        ))))
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().text_size(TEXT.sm).text_color(k.dim).child(value?.checkout ? "Top-level Git checkout" : "Navigate to a top-level Git checkout to select it."))
        .child(Button("repo-folder-cancel", { label: "Cancel", variant: "outline", onClick: (_e, cx) => cancel(cx) }))
        .child(Button("repo-folder-choose", { label: "Choose this folder", disabled: !canChoose, onClick: (_e, cx) => pick(value.path, cx) })));
  }
}
