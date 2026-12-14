// Adapted from `@bytemd/plugin-mermaid@1.22.0`, under the MIT license in `../bytemd/LICENSE`.
const chartIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linejoin="round" stroke-width="4" d="M17 6h14v9H17zM6 33h14v9H6zM28 33h14v9H28z"/><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M24 16v8M13 33v-9h22v9"/></svg>';

const diagrams = [
  {
    title: 'Fluxograma',
    code: `graph TD
Start --> Stop`,
  },
  {
    title: 'Diagrama de sequência',
    code: `sequenceDiagram
Alice->>John: Hello John, how are you?
John-->>Alice: Great!
Alice-)John: See you later!`,
  },
  {
    title: 'Diagrama de classes',
    code: `classDiagram
Animal <|-- Duck
Animal <|-- Fish
Animal <|-- Zebra
Animal : +int age
Animal : +String gender
Animal: +isMammal()
Animal: +mate()
class Duck{
+String beakColor
+swim()
+quack()
}
class Fish{
-int sizeInFeet
-canEat()
}
class Zebra{
+bool is_wild
+run()
}`,
  },
  {
    title: 'Gráfico de fluxo de estado',
    code: `stateDiagram-v2
[*] --> Still
Still --> [*]

Still --> Moving
Moving --> Still
Moving --> Crash
Crash --> [*]`,
  },
  {
    title: 'Entidade Relacionada',
    code: `erDiagram
CUSTOMER ||--o{ ORDER : places
ORDER ||--|{ LINE-ITEM : contains
CUSTOMER }|..|{ DELIVERY-ADDRESS : uses`,
  },
  {
    title: 'Diagrama de casos de uso',
    code: `journey
title My working day
section Go to work
Make tea: 5: Me
Go upstairs: 3: Me
Do work: 1: Me, Cat
section Go home
Go downstairs: 5: Me
Sit down: 5: Me`,
  },
  {
    title: 'Gráfico Gantt',
    code: `gantt
title A Gantt Diagram
dateFormat  YYYY-MM-DD
section Section
A task           :a1, 2014-01-01, 30d
Another task     :after a1  , 20d
section Another
Task in sec      :2014-01-12  , 12d
another task      : 24d`,
  },
  {
    title: 'Gráfico de Pizza',
    code: `pie title Pets adopted by volunteers
"Dogs" : 386
"Cats" : 85
"Rats" : 15`,
  },
  {
    title: 'Mindmaps',
    code: `mindmap
      Root
          A
            B
            C
    `,
  },
  {
    title: 'Timeline',
    code: `timeline
      title History of Social Media Platform
      2002 : LinkedIn
      2004 : Facebook
           : Google
      2005 : Youtube
      2006 : Twitter
      `,
  },
];

export const mermaidActions = [
  {
    title: 'Diagrama Mermaid',
    icon: chartIcon,
    cheatsheet: '```mermaid',
    handler: {
      type: 'dropdown',
      actions: diagrams.map(({ title, code }) => ({
        title,
        handler: {
          type: 'action',
          click({ appendBlock, codemirror, editor }) {
            const { line } = appendBlock(`\`\`\`mermaid\n${code}\n\`\`\``);

            editor.setSelection(codemirror.Pos(line + 1, 0), codemirror.Pos(line + code.split('\n').length));
            editor.focus();
          },
        },
      })),
    },
  },
];
