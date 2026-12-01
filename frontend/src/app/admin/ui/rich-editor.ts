import { ChangeDetectionStrategy, Component, ElementRef, HostListener, effect, model, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

type Command = {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly run: () => void;
  /** Reports whether the command is in effect at the caret, for the toolbar's pressed state. */
  readonly active?: () => boolean;
};

const isBlock = (tag: string) => () => document.queryCommandValue('formatBlock').toLowerCase() === tag;
const isState = (command: string) => () => document.queryCommandState(command);

/**
 * Minimal rich-text editor that produces only markup the API sanitizer keeps
 * (paragraphs, h2/h3, lists, quotes, links, bold/italic). "HTML" switches to source editing.
 */
@Component({
  selector: 'adm-rich-editor',
  imports: [FormsModule],
  template: `
    <div class="adm-rte" [class.is-source]="source()">
      <div class="adm-rte__bar" role="toolbar" aria-label="ტექსტის ფორმატირება">
        @for (group of groups; track $index) {
          <span class="adm-rte__group">
            @for (command of group; track command.id) {
              <button
                type="button"
                [class]="'adm-rte__btn adm-rte__btn--' + command.id"
                [class.is-active]="active().has(command.id)"
                [attr.aria-pressed]="command.active ? active().has(command.id) : null"
                [title]="command.title"
                [attr.aria-label]="command.title"
                [disabled]="source()"
                (mousedown)="$event.preventDefault()"
                (click)="command.run()"
              >
                {{ command.label }}
              </button>
            }
          </span>
        }
        <span class="adm-rte__spacer"></span>
        <button type="button" class="adm-rte__btn adm-rte__btn--source" [class.is-on]="source()" [attr.aria-pressed]="source()" title="HTML კოდის რედაქტირება" (click)="toggleSource()">
          &lt;/&gt; HTML
        </button>
      </div>
      @if (source()) {
        <textarea class="adm-rte__source" rows="12" spellcheck="false" [ngModel]="html() ?? ''" (ngModelChange)="html.set($event)"></textarea>
      } @else {
        <div
          #area
          class="adm-rte__area adm-prose"
          contenteditable="true"
          role="textbox"
          aria-multiline="true"
          data-placeholder="დაიწყეთ წერა…"
          [class.is-empty]="!html()"
          (focus)="onFocus()"
          (input)="onInput()"
          (blur)="onInput()"
          (keyup)="refreshActive()"
          (mouseup)="refreshActive()"
        ></div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RichEditor {
  readonly html = model<string | null>(null);
  protected readonly source = signal(false);
  protected readonly active = signal<ReadonlySet<string>>(new Set());
  private readonly area = viewChild<ElementRef<HTMLDivElement>>('area');

  protected readonly groups: readonly (readonly Command[])[] = [
    [
      { id: 'bold', label: 'B', title: 'მუქი (Ctrl+B)', run: () => this.exec('bold'), active: isState('bold') },
      { id: 'italic', label: 'I', title: 'დახრილი (Ctrl+I)', run: () => this.exec('italic'), active: isState('italic') },
    ],
    [
      { id: 'h2', label: 'H2', title: 'სათაური', run: () => this.exec('formatBlock', 'h2'), active: isBlock('h2') },
      { id: 'h3', label: 'H3', title: 'ქვესათაური', run: () => this.exec('formatBlock', 'h3'), active: isBlock('h3') },
      { id: 'p', label: '¶', title: 'აბზაცი', run: () => this.exec('formatBlock', 'p'), active: isBlock('p') },
      { id: 'quote', label: '❝', title: 'ციტატა', run: () => this.exec('formatBlock', 'blockquote'), active: isBlock('blockquote') },
    ],
    [
      { id: 'ul', label: '• სია', title: 'ბურთულებიანი სია', run: () => this.exec('insertUnorderedList'), active: isState('insertUnorderedList') },
      { id: 'ol', label: '1. სია', title: 'დანომრილი სია', run: () => this.exec('insertOrderedList'), active: isState('insertOrderedList') },
    ],
    [
      { id: 'link', label: 'ბმული', title: 'ბმულის დამატება', run: () => this.link() },
      { id: 'unlink', label: '⌫ ბმული', title: 'ბმულის მოხსნა', run: () => this.exec('unlink') },
      { id: 'clear', label: 'Tx', title: 'ფორმატის გასუფთავება', run: () => this.exec('removeFormat') },
    ],
  ];

  constructor() {
    // Push external value changes (load, language switch) into the editable area without moving the caret.
    effect(() => {
      const value = this.html() ?? '';
      const area = this.area()?.nativeElement;
      if (area && area.innerHTML !== value) {
        area.innerHTML = value;
      }
    });
  }

  @HostListener('document:selectionchange')
  protected refreshActive(): void {
    const area = this.area()?.nativeElement;
    const selection = document.getSelection();
    if (!area || !selection?.anchorNode || !area.contains(selection.anchorNode)) {
      if (this.active().size) {
        this.active.set(new Set());
      }
      return;
    }
    const on = new Set<string>();
    for (const command of this.groups.flat()) {
      try {
        if (command.active?.()) {
          on.add(command.id);
        }
      } catch {
        // queryCommand* can throw in some engines when the selection is in an odd state.
      }
    }
    this.active.set(on);
  }

  protected onFocus(): void {
    document.execCommand('defaultParagraphSeparator', false, 'p');
  }

  protected onInput(): void {
    const area = this.area()?.nativeElement;
    if (!area) {
      return;
    }
    const value = area.innerHTML === '<br>' ? '' : area.innerHTML;
    if (value !== (this.html() ?? '')) {
      this.html.set(value);
    }
  }

  protected toggleSource(): void {
    this.onInput();
    this.source.update((on) => !on);
  }

  private exec(command: string, value?: string): void {
    this.area()?.nativeElement.focus();
    document.execCommand(command, false, value);
    this.onInput();
    this.refreshActive();
  }

  private link(): void {
    const url = prompt('ბმულის მისამართი (https://…)', 'https://');
    if (url && /^(https?:\/\/|mailto:)/i.test(url)) {
      this.exec('createLink', url);
    }
  }
}
