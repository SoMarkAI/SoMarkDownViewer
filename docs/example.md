# SoMarkDown

Real pages are messy. People <hw>write on them by hand</hw>, <s>cross things out</s>, <u>underline</u> what matters and <u><u>underline it twice</u></u>, tick [x] boxes, leave blanks <blank></blank>, draw an <img> in the middle of a line, put a <stamp>SEAL</stamp> at the end and spill coffee on the very <unclear></unclear> you need. **SoMarkDown** writes ==all of it== as plain text: Markdown for people, an output format for models.

: **Table 1:** One page from a lab: printed, filled in by hand, corrected and stamped.

<table>
  <tr>
    <th colspan="4">LAB REPORT · Synthesis of Aspirin</th>
  </tr>
  <tr>
    <td>Name</td>
    <td><blank><hw>Li Ming 李明</hw></blank></td>
    <td>Date</td>
    <td><blank><hw><s>5/11</s> 5/12</hw></blank></td>
  </tr>
  <tr>
    <td>Reaction</td>
    <td colspan="3">$$ \smiles{O=C(O)c1ccccc1O} \xrightarrow[\ce{H2SO4},\ 85\,^\circ\text{C}]{\ce{(CH3CO)2O}} \smiles{CC(=O)Oc1ccccc1C(=O)O} + \ce{CH3COOH} $$</td>
  </tr>
  <tr>
    <td>Yield^1^</td>
    <td colspan="3"><hw>$$ \eta = \frac{m}{m_0} \times 100\% = \frac{2.08\ \text{g}}{2.61\ \text{g}} \times 100\% = 79.7\% $$</hw></td>
  </tr>
  <tr>
    <td>Safety</td>
    <td>[x] Goggles [x] Gloves<br>[ ] Lab coat <hw>left it at home</hw></td>
    <td rowspan="2">Crystals</td>
    <td rowspan="2"><img></td>
  </tr>
  <tr>
    <td>Notes</td>
    <td>The crystals are <s>yellow</s> <hw>white needles</hw>. They melt at <hw>135</hw> °C and smell of <unclear></unclear>.</td>
  </tr>
  <tr>
    <td>Teacher</td>
    <td><hw>Good work! But bring your coat. 很好</hw></td>
    <td>Seal</td>
    <td><stamp>Chemistry Lab<br>PASSED</stamp></td>
  </tr>
</table>

<footnote>1 The theoretical yield is calculated from **2.00 g** of salicylic acid.</footnote>

## Emphasis

**Bold**, *italic*, ***both at once***, ~~struck out~~, ==highlighted==, `code` and [links](https://somark.ai/). Small characters go up and down: E = mc^2^ and H~2~O, or x<sup>n + 1</sup> and a<sub>i, j</sub> when there are spaces in them. An underline can have as many lines as a grammar lesson needs, even under a part of another one:

> <u>The quick brown <u>fox</u></u> <u><u>jumps</u></u> <u><u><u>over the lazy dog</u></u></u>.

The line does not have to be straight, or even a line. As a `shape`, it can be `wavy`, `dashed` or `dotted`, become a mark below every character with `emphasis`, `emphasis-circle` or `emphasis-triangle`, or go around the whole text as a `circle` or a `box`:

> 1. Find the mistakes: She <u shape="wavy">don't</u> like <u shape="dashed">to swimming</u> <u shape="dotted">in the winter</u>.
> 2. Box the subject and circle the verb: <u shape="box">The old man</u> <u shape="circle">feeds</u> the birds every morning.
> 3. How do you read the marked characters? <u shape="emphasis">长</u>大, 银<u shape="emphasis-circle">行</u>, 音<u shape="emphasis-triangle">乐</u>
> 4. Which of these is <u>always <u shape="emphasis">wrong</u></u>? &nbsp; A. <u shape="wavy">$x + 1 = x$</u> &nbsp; B. <u shape="wavy">$x^2 = x$</u>

## Handwriting and corrections

What was written by hand stands in `<hw>`, what was crossed out in `<s>`, and what nobody can read becomes `<unclear>`. This is a school essay after the teacher was done with it:

> Last summer I <s>go</s> <hw>went</hw> to Xi'an with my <s>grand mother</s> <hw>grandmother</hw>. We <u>climbed the city wall</u> <hw>nice!</hw> and ate so many dumplings that we <s>can't</s> <hw>couldn't</hw> <unclear></unclear> any more.
>
> <hw>Lovely story, watch your tenses. 92 分，加油！</hw>

## Lists and checkboxes

- Items start with `-`, `+` or `*`, and can contain other lists.
  1. Numbered items count on by themselves,
  1. even when every one of them is written as `1.`
- [x] An item can start with a checkbox, and a text can have them [x] here or [ ] there.

<table>
<tr><th>To do</th><th>Exam</th></tr>
<tr valign="top">
<td>

- [x] Read the instructions
- [x] Ask <s>Tom</s> <hw>Anna</hw> for help
- [ ] Sign the form
- [ ] <hw>Buy a new pen!!</hw>

</td>
<td>

1) The capital of France is <blank><hw>Paris</hw></blank>.
2) $\sqrt{144} =$ <blank><hw><s>$14$</s> $12$</hw></blank>
5) Water boils at <blank></blank> °C.
6) Is $\pi$ a rational number? [ ] Yes [x] No

</td>
</tr>
</table>

## Blanks to fill in

A place to fill in is a `<blank>`, and only the answer goes into it: when the tag is empty, nobody has answered yet. Brackets are printed on the page, so they stay in the text around the tag. Whatever cannot be typed, such as a box, is a `shape`: `line`, `none`, `box`, `circle` or `grid`.

> 1. Which of them is a mammal? (<blank><hw>B</hw></blank>) &nbsp; A. Shark &nbsp; B. Dolphin &nbsp; C. Penguin
> 2. The novel *Emma* was written by <blank><hw>Jane <s>Austin</s> Austen</hw></blank> in <blank><hw><unclear></unclear></hw></blank>, and *Dracula* by <blank></blank>.
> 3. Write <, > or = in the circles: $\frac{1}{2}$ <blank shape="circle"><hw>></hw></blank> $\frac{1}{3}$ and 0.3 <blank shape="circle"></blank> 0.25
> 4. Find the numbers: 3 + <blank shape="box"><hw>5</hw></blank> = 8 and 6 × <blank shape="box"></blank> = 42
> 5. Write the words in Chinese: spring <blank shape="grid"><hw>春天</hw></blank> and snow <blank shape="grid"></blank>

In a formula, a blank is a command, and its shape stands in square brackets: `\blank{}`, `\blank{6}` or `\blank[box]{}`.

$$ \frac{3}{5} = \frac{\blank{6}}{10} = \frac{(\blank{})}{25} \qquad\qquad \ce{2H2 + \blank{\ce{O2}} -> 2\blank{}} \qquad\qquad 7 \times \blank[box]{} = 63 $$

## Images

An `<img>` without an address stands for a picture that stayed on paper: turn the <img> knob, then press <img> to start. With an address, the picture itself is shown: the square brackets hold a description of it, and the quotes after the address hold the text that was recognized in it.

<table>
<tr valign="top">
<td>

![A cat with tentacles in the white armour of a stormtrooper, holding a blaster.](https://octodex.github.com/images/stormtroopocat.jpg)

: **Figure 1:** The Stormtroopocat.

</td>
<td>

![A poster of an octocat in red, beige and blue, with a slogan at the bottom.](https://octodex.github.com/images/baracktocat.jpg "YES WE CODE")

: **Figure 2:** The Baracktocat.

</td>
</tr>
</table>

## Formulas

Short ones such as $e^{i\pi} + 1 = 0$ fit into a line of text. Others get a line of their own, with a number after it, printed or handwritten.

$$ \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi} $$(1)

$$ \begin{aligned} \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} & \nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t} \\ \nabla \cdot \mathbf{B} &= 0 & \nabla \times \mathbf{B} &= \mu_0 \mathbf{J} + \mu_0 \varepsilon_0 \frac{\partial \mathbf{E}}{\partial t} \end{aligned} $$......(2)

<hw>$$ x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} $$(3)</hw>

## Chemical structures

A molecule is written in [SMILES](https://en.wikipedia.org/wiki/SMILES), a reaction such as $\ce{CO2 + C -> 2 CO}$ in mhchem. Both are part of a formula, so they can be combined with everything else in it.

| Coffee | Vanilla | Mint |
| :---: | :---: | :---: |
| $\smiles{CN1C=NC2=C1C(=O)N(C(=O)N2C)C}$ | $\smiles{COc1cc(C=O)ccc1O}$ | $\smiles{CC(C)C1CCC(C)CC1O}$ |
| <hw>caffeine</hw> | <hw>vanillin</hw> | <hw>menthol</hw> |

$$\Delta G_{total} = \underbrace{\Delta G^{\ominus}}_{\text{Standard}} + RT \ln \left( \frac{[\text{ADP}] \cdot [P_i]}{[\smiles{C1=NC(=C2C(=N1)N(C=N2)[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)OP(=O)(O)OP(=O)(O)O)O)O)N}]} \right) < 0$$

## Tables

Cells that span rows or columns need an HTML table, like the lab report above. For everything else there are Markdown tables.

: **Table 2:** The marks of this page at a glance.

| You write | You get | You write | You get |
| :--- | :---: | :--- | :---: |
| `<hw>Li Ming</hw>` | <hw>Li Ming</hw> | `<s>nine</s>` | <s>nine</s> |
| `<u><u>twice</u></u>` | <u><u>twice</u></u> | `==bright==` | ==bright== |
| `<unclear></unclear>` | <unclear></unclear> | `[x]` and `[ ]` | [x] [ ] |
| `<stamp>PAID</stamp>` | <stamp>PAID</stamp> | `(<blank></blank>)` | (<blank></blank>) |
| `<u shape="wavy">hm</u>` | <u shape="wavy">hm</u> | `<u shape="box">key</u>` | <u shape="box">key</u> |
| `$\ce{SO4^2-}$` | $\ce{SO4^2-}$ | `$\frac{1}{2}$` | $\frac{1}{2}$ |
| `$\smiles{c1ccccc1}$` | $\smiles{c1ccccc1}$ | `<img>` | <img> |

## Code

Install the package with `npm install somarkdown`, then turn a text into HTML:

```js
import SoMarkDown from 'somarkdown';

const smd = new SoMarkDown();
const html = smd.render('Name: <blank><hw>Li Ming</hw></blank> [x] Paid');
```

## Diagrams

[Mermaid](https://mermaid.js.org/) diagrams are written in a `<mermaid>` tag or in a code block with the language `mermaid`.

: **Figure 3:** SoMark turns paper into SoMarkDown, for people and for models.

<mermaid>
graph LR
  A[Paper] --> B{SoMark}
  B --> C[People]
  B --> D[Models]
</mermaid>

```mermaid
sequenceDiagram
  participant U as You
  participant S as SoMarkDown
  U->>S: Markdown
  S-->>U: HTML
```

## The rest of Markdown

> Quotes can be nested
>> by adding more signs
>>> in front of the text.

<table>
<tr valign="top">
<td>

# One
## Two
### Three
#### Four
##### Five
###### Six

</td>
<td>

Lists can start with any number:

57. fifty-seven
1. fifty-eight

---

Three dashes draw a line, and `[[toc]]` is replaced with a table of contents.

<hw>That's all! Now change something in the source and watch this page. 试试看</hw> <stamp>THE END</stamp>

</td>
</tr>
</table>
