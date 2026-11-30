// Java, unit 7: the capstone. Format and rules: docs/CONTENT_GUIDE.md (section 7, "Java and C").
// One project over three lessons: a pet hotel. The complete program is longer than one code box (14 lines), so
// the lessons show it in parts: the class Pet, its method tag() and the inside of main. Those parts are not run on
// their own (norun). Items that run use a short, complete version that keeps the same class, constructor and
// method names, and leaves out what the item does not need. The prompts say so.
//
// The complete program at the end of part 3 (checked with the real JDK):
//   import java.util.*;
//   public class Main {
//       public static void main(String[] args) {
//           ArrayList<Pet> pets = new ArrayList<>();
//           pets.add(new Pet("Milo", 3));
//           pets.add(new Pet("Luna", 8));
//           pets.add(new Pet("Biscuit", 5));
//           System.out.println("== Pet Hotel ==");
//           int total = 0;
//           for (Pet p : pets) {
//               System.out.println(p.tag());
//               total += p.bill();
//           }
//           System.out.println("Guests: " + pets.size());
//           System.out.println("Total: " + total);
//       }
//   }
//   class Pet {
//       String name;
//       int days;
//       Pet(String n, int d) { name = n; days = d; }
//       boolean longStay() { return days >= 7; }
//       int bill() {
//           if (longStay()) {
//               return days * 8;
//           }
//           return days * 10;
//       }
//       String tag() {
//           String t = name.toUpperCase();
//           t += ": " + bill();
//           if (longStay()) {
//               t += " (long stay)";
//           }
//           return t;
//       }
//   }
export default {
  id: 'java-u7',
  title: 'Capstone project',
  blurb: 'Build a complete program, step by step: a pet hotel with a class, a list, rules and a report.',
  lessons: [
    // ------------------------------------------------------------------ part 1
    {
      id: 'java-capstone-1',
      title: 'Build: a pet hotel, part 1',
      concept: 'planning a program with a class and a list of objects',
      goals: [
        'Plan the data of a program as a class with a constructor',
        'Keep many objects in an `ArrayList` and visit them in a loop',
        'Add a first method that works out a bill',
      ],
      steps: [
        {
          kind: 'teach',
          title: 'The project: a pet hotel',
          text: 'In these three lessons you build one program: a **pet hotel**. Families leave their pets there for a few days. The program stores every guest, works out each bill and prints a report.\n\nEach guest is an object of the class `Pet`, with a name and a number of days. The constructor sets both fields. Its parameters are short names, `n` and `d`, so `this` is not needed. In your own code, clear names with `this.name = name;` are easier to read.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Milo", 3);', '        System.out.println(a.name);', '        System.out.println(a.days);', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '}'],
          output: ['Milo', '3'],
        },
        {
          kind: 'predict',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Pepper", 2);', '        Pet b = new Pet("Coco", 6);', '        a.days = a.days + 1;', '        System.out.println(b.name);', '        System.out.println(a.days);', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '}'],
          answer: ['Coco', '3'],
          options: [['Pepper', '3'], ['Coco', '7']],
          explain: 'Each object has its own fields. `b.name` is `Coco`. Only `a.days` changes, from 2 to 3, and `b` keeps its 6 days.',
        },
        {
          kind: 'teach',
          title: 'Many guests: an ArrayList of objects',
          text: 'A hotel has many guests, so `main` keeps them in an `ArrayList<Pet>` called `pets`. `pets.add(new Pet("Luna", 8));` makes a new object and adds it in one step. `pets.get(1)` is the second guest, and `.name` reads its field.\n\nA complete program that uses `ArrayList` starts with `import java.util.*;`. In the short snippets of earlier lessons, this line was added for you.',
          code: ['import java.util.*;', 'public class Main {', '    public static void main(String[] args) {', '        ArrayList<Pet> pets = new ArrayList<>();', '        pets.add(new Pet("Milo", 3));', '        pets.add(new Pet("Luna", 8));', '        System.out.println(pets.get(1).name);', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '}'],
          output: 'Luna',
        },
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['import java.util.*;', 'public class Main {', '    public static void main(String[] args) {', '        ArrayList<Pet> pets = new ArrayList<>();', '        pets.add(new Pet("Biscuit", 5));', '        pets.add(new Pet("Rolo", 4));', '        System.out.println(pets.get(1).days);', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '}'],
          answer: '4',
          explain: 'Lists count from 0, so `pets.get(1)` is the second guest, `Rolo`. Rolo stays 4 days.',
        },
        {
          kind: 'teach',
          title: 'Visit every guest',
          text: 'A for-each loop visits every guest: `for (Pet p : pets)` means "for every `Pet p` in `pets`". Inside the loop, `p` is the current guest, so `p.name` is its name.\n\nThe whole program is now too long for one box. This card shows only the inside of `main`. The class `Pet` stays the same as above.',
          code: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Milo", 3));', 'pets.add(new Pet("Luna", 8));', 'pets.add(new Pet("Biscuit", 5));', 'for (Pet p : pets) {', '    System.out.println(p.name + ": " + p.days);', '}'],
          norun: true,
          output: ['Milo: 3', 'Luna: 8', 'Biscuit: 5'],
        },
        {
          kind: 'order',
          prompt: 'These lines go inside `main`. Put them in order so the program prints `Kiki` and then `Rolo`, one name per line.',
          lines: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Kiki", 2));', 'pets.add(new Pet("Rolo", 4));', 'for (Pet p : pets) {', '    System.out.println(p.name);', '}'],
          strict: true,
          norun: true,
          hints: [
            'A list must exist before you can add to it, and the guests must be in the list before the loop visits them.',
            'The loop visits the guests in the order they were added. The `println` line belongs inside the loop.',
          ],
          explain: 'First the empty list, then the guests in the order they should be printed, then the loop. The print is inside the loop, so it runs once for each guest.',
        },
        {
          kind: 'teach',
          title: 'The first feature: the bill',
          text: 'The hotel charges `10` coins for each day. A method `bill()` in the class works out the bill of one guest. It uses the field `days` of its own object, so it needs no parameter.\n\nThis short version has one guest and no list, so the whole program fits in the box.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Milo", 3);', '        System.out.println(a.bill());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    int bill() { return days * 10; }', '}'],
          output: '30',
        },
        {
          kind: 'predict',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Tofu", 4);', '        Pet b = new Pet("Mochi", 2);', '        System.out.println(a.bill() + b.bill());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    int bill() { return days * 10; }', '}'],
          answer: '60',
          options: ['4020', '6'],
          explain: '`a.bill()` gives back 40 and `b.bill()` gives back 20. Both are numbers, so `+` adds them to 60.',
        },
        {
          kind: 'fill',
          prompt: 'Complete this short version so it prints the bill of `Pip`, who stays `6` days.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Pip", 6);', '        System.out.println(a.___());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    ___ bill() { return days * 10; }', '}'],
          blanks: ['bill', 'int'],
          bank: ['bill', 'int', 'void', 'days', 'String'],
          output: '60',
          hints: [
            'One blank calls a method on the object `a`. The other blank says what kind of value that method gives back.',
            'The method gives back `days * 10`. What type is a whole number?',
          ],
          explain: '`a.bill()` calls the method for Pip. The method gives back a whole number, so its return type is `int`: 6 * 10 is 60.',
        },
        {
          kind: 'spot',
          prompt: '`Nala` stays `5` days, so her bill should be `50`. This program prints `15`. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Nala", 5);', '        System.out.println(a.bill());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    int bill() { return days + 10; }', '}'],
          bugLine: 11,
          fix: '    int bill() { return days * 10; }',
          expect: '50',
          explain: 'Each day costs 10 coins, so the bill is the days **times** 10. `days + 10` adds only 10 once.',
        },
        {
          kind: 'mcq',
          prompt: 'This is the inside of `main` at the end of part 1. `Pet` has the method `bill()` from above. What is the **last** line it prints?',
          code: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Milo", 3));', 'pets.add(new Pet("Luna", 8));', 'pets.add(new Pet("Biscuit", 5));', 'for (Pet p : pets) {', '    System.out.print(p.name + ": ");', '    System.out.println(p.bill());', '}'],
          mono: true,
          options: [
            { t: 'Biscuit: 50', ok: true },
            { t: 'Milo: 30', why: 'Milo was added first, so his line comes first. The loop visits the guests in the order they were added.' },
            { t: 'Biscuit: 5', why: '`p.bill()` gives back the bill, which is the days times 10, not the days.' },
            { t: 'Total: 160', why: 'Nothing in this code adds the bills up yet. The loop prints one line per guest.' },
          ],
          explain: 'The loop prints one line per guest, in the order they were added. Biscuit is last, and 5 days cost 50 coins.',
        },
      ],
      worked: {
        title: 'Worked example: a bike rental',
        problem: 'A bike rental charges `4` coins per hour. Write a class `Bike` with a name and a number of hours, a constructor, and a method `cost()`. Then print the cost of a bike rented for `3` hours.',
        steps: [
          { label: 'Plan the fields', text: 'Each bike needs a name (a `String`) and the hours (an `int`), here called `hrs`.', code: ['class Bike {', '    String name;', '    int hrs;', '}'] },
          { label: 'Write the constructor', text: 'The parameters `n` and `h` have other names than the fields, so `this` is not needed.', code: 'Bike(String n, int h) { name = n; hrs = h; }' },
          { label: 'Add the method', text: 'The cost uses the field `hrs` of the object, so `cost()` needs no parameter.', code: 'int cost() { return hrs * 4; }' },
          { label: 'Use it in main', text: 'Make one object with `new` and print what `cost()` gives back: 3 * 4 is 12.' },
        ],
        code: ['public class Main {', '    public static void main(String[] args) {', '        Bike b = new Bike("Red Arrow", 3);', '        System.out.println(b.cost());', '    }', '}', 'class Bike {', '    String name;', '    int hrs;', '    Bike(String n, int h) { name = n; hrs = h; }', '    int cost() { return hrs * 4; }', '}'],
        output: '12',
      },
      pool: [
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Toy t = new Toy("Yo-yo", 6);', '        System.out.print(t.name + ": ");', '        System.out.println(t.pair());', '    }', '}', 'class Toy {', '    String name;', '    int cost;', '    Toy(String n, int c) { name = n; cost = c; }', '    int pair() { return cost * 2; }', '}'],
          answer: 'Yo-yo: 12',
          explain: 'The constructor stores `Yo-yo` and 6. `t.pair()` uses the field `cost` of the same object and gives back 6 * 2, which is 12.',
        },
        {
          kind: 'predict',
          code: ['import java.util.*;', 'public class Main {', '    public static void main(String[] args) {', '        ArrayList<Owl> park = new ArrayList<>();', '        park.add(new Owl("Hoot", 4));', '        park.add(new Owl("Echo", 2));', '        System.out.println(park.get(1).name);', '    }', '}', 'class Owl {', '    String name;', '    int age;', '    Owl(String n, int a) { name = n; age = a; }', '}'],
          answer: 'Echo',
          options: ['Hoot', '2'],
          explain: 'Index 1 is the second object in the list, the owl `Echo`. `.name` reads its name, not its age.',
        },
        {
          kind: 'fill',
          prompt: 'Complete the constructor so a new kite stores its name and its size. The program should print `Swoop3`: the name, then the size.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Kite k = new Kite("Swoop", 3);', '        System.out.println(k.name + k.size);', '    }', '}', 'class Kite {', '    String name;', '    int size;', '    Kite(String n, int s) {', '        name = ___;', '        size = ___;', '    }', '}'],
          blanks: ['n', 's'],
          bank: ['n', 's', 'name', 'size'],
          output: 'Swoop3',
          explain: 'The constructor copies each parameter into its field: `n` into `name` and `s` into `size`. `name = name` would only copy the field into itself.',
        },
        {
          kind: 'spot',
          prompt: '`Tibbles` is `3` years old, so this program should print `3`. It prints `0`. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Cat c = new Cat("Tibbles", 3);', '        System.out.println(c.age);', '    }', '}', 'class Cat {', '    String name;', '    int age;', '    Cat(String n, int a) {', '        name = n;', '        age = age;', '    }', '}'],
          bugLine: 12,
          fix: '        age = a;',
          expect: '3',
          explain: '`age = age` copies the field into itself, so it keeps its start value 0. The value 3 arrives in the parameter `a`, so the line must be `age = a`.',
        },
        {
          kind: 'mcq',
          prompt: 'The list `ArrayList<Dog> pack` holds objects of a class `Dog` with the constructor `Dog(String n, int a)`. Which line adds a dog called `Rex` who is `4`?',
          mono: true,
          options: [
            { t: 'pack.add(new Dog("Rex", 4));', ok: true },
            { t: 'pack.add(Dog("Rex", 4));', why: 'An object is made with `new`. Without it, Java looks for a method called `Dog`.' },
            { t: 'pack.add("Rex", 4);', why: 'The list holds `Dog` objects, so `add` needs one `Dog`, not a String and a number.' },
            { t: 'pack[0] = new Dog("Rex", 4);', why: 'Square brackets work only for arrays. An `ArrayList` uses methods like `add`.' },
          ],
          explain: '`new Dog("Rex", 4)` makes the object, and `add` puts it at the end of the list.',
        },
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Box b = new Box(3, 5);', '        b.w = 4;', '        System.out.println(b.area());', '    }', '}', 'class Box {', '    int w;', '    int h;', '    Box(int a, int c) { w = a; h = c; }', '    int area() { return w * h; }', '}'],
          answer: '20',
          explain: 'The box starts as 3 by 5, but then `w` becomes 4. `area()` uses the fields as they are when it runs: 4 * 5 is 20.',
        },
        {
          kind: 'fill',
          prompt: 'Complete the code so it makes a list of foxes, adds `Rusty` and prints his name.',
          code: ['import java.util.*;', 'public class Main {', '    public static void main(String[] args) {', '        ArrayList<___> den = new ArrayList<>();', '        den.___(new Fox("Rusty", 5));', '        System.out.println(den.get(0).name);', '    }', '}', 'class Fox {', '    String name;', '    int age;', '    Fox(String n, int a) { name = n; age = a; }', '}'],
          blanks: ['Fox', 'add'],
          bank: ['Fox', 'add', 'String', 'fox', 'get'],
          output: 'Rusty',
          explain: 'Between `<` and `>` goes the class of the elements, `Fox`, with a capital F like the class. `add` puts the new object into the list.',
        },
        {
          kind: 'spot',
          prompt: 'This program should print `blue 7`, but it does not compile. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pen p = new Pen("blue");', '        System.out.print(p.color + " ");', '        System.out.println(p.ink);', '    }', '}', 'class Pen {', '    String color;', '    int ink;', '    Pen(String c, int i) { color = c; ink = i; }', '}'],
          bugLine: 3,
          fix: '        Pen p = new Pen("blue", 7);',
          expect: 'blue 7',
          error: 'CompileError',
          explain: 'The constructor needs two arguments: a String and an `int`. With only one argument, no constructor fits, so the program does not compile.',
        },
        {
          kind: 'mcq',
          prompt: 'A class `Plant` has the field `int height` and the method `int doubled() { return height * 2; }`. Why does `doubled` need no parameter?',
          options: [
            { t: 'It can use the field `height` of its own object', ok: true },
            { t: 'Methods in a class can never have parameters', why: 'Methods in a class can have parameters. This one does not need any.' },
            { t: 'The height is always the same for every plant', why: 'Each object has its own `height`. The method uses the height of the plant it is called on.' },
            { t: 'It reads the height from a variable in `main`', why: 'A method cannot see the variables of `main`. It uses the field of its object.' },
          ],
          explain: 'A method of a class can use the fields of the object it is called on. So `p.doubled()` uses the height of the plant `p`.',
        },
        {
          kind: 'predict',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Cup c = new Cup(110);', '        System.out.println(c.sips());', '    }', '}', 'class Cup {', '    int ml;', '    Cup(int m) { ml = m; }', '    int sips() { return ml / 25; }', '}'],
          answer: '4',
          options: ['4.4', '5'],
          explain: '`ml` and 25 are both `int`, so this is integer division: 25 fits into 110 four times, and the rest is dropped.',
        },
      ],
    },

    // ------------------------------------------------------------------ part 2
    {
      id: 'java-capstone-2',
      title: 'Build: a pet hotel, part 2',
      concept: 'adding rules and totals to a program with objects',
      goals: [
        'Add a rule with `if` inside a method of the class',
        'Let one method call another method of the same object',
        'Add up the bills of all guests with a loop',
      ],
      steps: [
        {
          kind: 'teach',
          title: 'The project so far: the class',
          text: 'Welcome back to the pet hotel. This is the class `Pet` from part 1, with a small `main` that tests it.\n\nEach `Pet` has a name and a number of days. The constructor sets both fields, and `bill()` gives back `10` coins for each day. The next card shows the real `main` of the project.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Milo", 3);', '        System.out.println(a.bill());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    int bill() { return days * 10; }', '}'],
          output: '30',
        },
        {
          kind: 'predict',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Juno", 6);', '        Pet b = new Pet("Ziggy", 2);', '        System.out.println(a.bill() - b.bill());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    int bill() { return days * 10; }', '}'],
          answer: '40',
          options: ['4', '80'],
          explain: 'Juno pays 6 * 10 = 60 and Ziggy pays 2 * 10 = 20. The program subtracts the bills, not the days: 60 - 20 is 40.',
        },
        {
          kind: 'teach',
          title: 'The project so far: main',
          text: 'This is the inside of `main` from part 1. It keeps the guests in an `ArrayList<Pet>` and prints one line for each guest. Together with the class above, this is the whole program so far.\n\nIn this lesson you add the main logic: a lower price for long stays, and the total of all bills.',
          code: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Milo", 3));', 'pets.add(new Pet("Luna", 8));', 'pets.add(new Pet("Biscuit", 5));', 'for (Pet p : pets) {', '    System.out.print(p.name + ": ");', '    System.out.println(p.bill());', '}'],
          norun: true,
          output: ['Milo: 30', 'Luna: 80', 'Biscuit: 50'],
        },
        {
          kind: 'mcq',
          prompt: 'Look at the inside of `main` above. Which line runs once for **every** guest?',
          mono: true,
          options: [
            { t: 'System.out.println(p.bill());', ok: true },
            { t: 'pets.add(new Pet("Luna", 8));', why: 'This line runs once and adds only Luna. It is not inside the loop.' },
            { t: 'ArrayList<Pet> pets = new ArrayList<>();', why: 'The list is made only once, before the guests are added.' },
          ],
          explain: 'Only the lines inside the braces of the `for` loop run once per guest. The other lines run once in total.',
        },
        {
          kind: 'teach',
          title: 'A rule for long stays',
          text: 'Long stays get a lower price: from `7` days on, each day costs `8` coins instead of `10`. The rule belongs in `bill()`, because the bill is worked out there.\n\nA new method `longStay()` answers the question "is this a long stay?". `bill()` calls it by its name. Inside a class, a method can call another method of the same object without an object and a dot.',
          code: ['class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    boolean longStay() { return days >= 7; }', '    int bill() {', '        if (longStay()) {', '            return days * 8;', '        }', '        return days * 10;', '    }', '}'],
          norun: true,
        },
        {
          kind: 'predict',
          prompt: 'Here is the rule from `bill()`, tested with a plain variable `days` instead of a field. What does it print? Type the output.',
          code: ['int days = 9;', 'if (days >= 7) {', '    System.out.println(days * 8);', '} else {', '    System.out.println(days * 10);', '}'],
          answer: '72',
          explain: '9 is 7 or more, so it is a long stay and each day costs 8 coins: 9 * 8 is 72.',
        },
        {
          kind: 'fill',
          prompt: 'Complete `bill()` so long stays cost `8` coins a day and other stays `10` coins a day. The method `longStay()` is in the class above.',
          code: ['int bill() {', '    if (___()) {', '        return days * 8;', '    }', '    ___ days * 10;', '}'],
          blanks: ['longStay', 'return'],
          bank: ['longStay', 'return', 'bill', 'days', 'print'],
          norun: true,
          hints: [
            'The `if` needs a question with a `true` or `false` answer. Which method of the class answers such a question?',
            'The last line must hand the normal price back to the place where `bill()` was called.',
          ],
          explain: '`longStay()` gives back a boolean, so it fits in the `if`. The last line uses `return` to give back the normal price when the stay is not long.',
        },
        {
          kind: 'teach',
          title: 'Step 2: the total',
          text: 'The owner also wants the total of all bills. This is the accumulator from the loops unit: start `total` at `0` before the loop, add each bill inside the loop, and print the total once, after the loop.\n\nThis is the end of `main`. The list `pets` is made as before. With the new rule, Luna now pays 8 * 8.',
          code: ['int total = 0;', 'for (Pet p : pets) {', '    System.out.print(p.name + ": ");', '    System.out.println(p.bill());', '    total += p.bill();', '}', 'System.out.println("Total: " + total);'],
          norun: true,
          output: ['Milo: 30', 'Luna: 64', 'Biscuit: 50', 'Total: 144'],
        },
        {
          kind: 'order',
          prompt: 'The list `pets` already holds the guests. Put these lines of `main` in order so the program prints the total of all bills once, at the end.',
          lines: ['int total = 0;', 'for (Pet p : pets) {', '    total += p.bill();', '}', 'System.out.println("Total: " + total);'],
          distractors: ['    total = p.bill();'],
          strict: true,
          norun: true,
          hints: [
            'An accumulator has three parts: a start value, a line that adds inside the loop, and a print after the loop.',
            'One of the lines inside the loop would replace the total instead of adding to it. Leave it out.',
          ],
          explain: '`total` starts at 0 before the loop. Inside the loop, `+=` adds each bill. The print comes after the loop, so it shows the total only once.',
        },
        {
          kind: 'spot',
          prompt: 'A stay of `7` days or more is a long stay. `Juno` stays exactly `7` days, so this short version should print `true`. It prints `false`. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Juno", 7);', '        System.out.println(a.longStay());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    boolean longStay() { return days > 7; }', '}'],
          bugLine: 11,
          fix: '    boolean longStay() { return days >= 7; }',
          expect: 'true',
          explain: '"7 days or more" includes 7. `days > 7` is `false` for exactly 7, so the rule needs `>=`.',
        },
        {
          kind: 'predict',
          prompt: 'This short version has only `longStay()`. What does it print? Type the output.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Pet a = new Pet("Otis", 12);', '        Pet b = new Pet("Bean", 6);', '        System.out.println(a.longStay());', '        System.out.println(b.longStay());', '    }', '}', 'class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    boolean longStay() { return days >= 7; }', '}'],
          answer: ['true', 'false'],
          explain: 'Each call checks the days of its own object. Otis stays 12 days, which is 7 or more. Bean stays 6 days, which is less.',
        },
        {
          kind: 'mcq',
          prompt: 'This is the class `Pet` at the end of part 2. What does `bill()` give back for a pet that stays `10` days?',
          code: ['class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    boolean longStay() { return days >= 7; }', '    int bill() {', '        if (longStay()) {', '            return days * 8;', '        }', '        return days * 10;', '    }', '}'],
          options: [
            { t: '80', ok: true },
            { t: '100', why: '10 days is 7 or more, so `longStay()` is `true` and the cheaper price is used.' },
            { t: '8', why: '8 is the price of one day. The method multiplies it by the number of days.' },
            { t: '180', why: 'Only one `return` runs. After `return days * 8;` the method ends.' },
          ],
          explain: '`longStay()` is `true` for 10 days, so `bill()` returns 10 * 8 = 80 and ends there.',
        },
      ],
      worked: {
        title: 'Worked example: ticket prices',
        problem: 'Children under `12` pay `4` coins for a ticket, everyone else pays `6`. The ages are `{8, 35, 10}`. Print the total for all tickets.',
        steps: [
          { label: 'Store the data', code: 'int[] ages = {8, 35, 10};' },
          { label: 'Start the accumulator', text: 'The total starts at 0, before the loop.', code: 'int total = 0;' },
          { label: 'Apply the rule in the loop', text: 'For each age, an `if` chooses the price, and `+=` adds it to the total.', code: ['for (int a : ages) {', '    if (a < 12) {', '        total += 4;', '    } else {', '        total += 6;', '    }', '}'] },
          { label: 'Show the result', text: 'Two children and one adult: 4 + 6 + 4 is 14.', code: 'System.out.println(total);' },
        ],
        code: ['int[] ages = {8, 35, 10};', 'int total = 0;', 'for (int a : ages) {', '    if (a < 12) {', '        total += 4;', '    } else {', '        total += 6;', '    }', '}', 'System.out.println(total);'],
        output: '14',
      },
      pool: [
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Tile t = new Tile(3);', '        System.out.println(t.paint());', '    }', '}', 'class Tile {', '    int w;', '    Tile(int a) { w = a; }', '    int area() { return w * w; }', '    int paint() { return area() * 2; }', '}'],
          answer: '18',
          explain: '`paint()` calls `area()` of the same object. `area()` gives back 3 * 3 = 9, and `paint()` doubles it to 18.',
        },
        {
          kind: 'predict',
          code: ['int km = 12;', 'int fare = km * 3;', 'if (km > 10) {', '    fare = fare - 5;', '}', 'System.out.println(fare);'],
          answer: '31',
          options: ['36', '7'],
          explain: 'The fare starts at 12 * 3 = 36. 12 is more than 10, so the rule takes 5 off: 36 - 5 is 31.',
        },
        {
          kind: 'fill',
          prompt: 'Complete the code so it adds up all the bills in the list and prints `50`.',
          code: ['ArrayList<Integer> bills = new ArrayList<>();', 'bills.add(12);', 'bills.add(30);', 'bills.add(8);', 'int sum = ___;', 'for (int b : bills) {', '    sum ___ b;', '}', 'System.out.println(sum);'],
          blanks: ['0', '+='],
          bank: ['0', '+=', '1', '=', '-='],
          output: '50',
          explain: 'An accumulator starts at 0, and `+=` adds each bill to it: 12 + 30 + 8 is 50. With `=`, only the last bill would be left.',
        },
        {
          kind: 'spot',
          prompt: 'A parcel costs `3` coins, or `8` coins when it weighs **more than** `5` kg. This parcel weighs exactly `5` kg, so the program should print `3`. It prints `8`. Tap the line with the bug.',
          code: ['int kg = 5;', 'int cost = 3;', 'if (kg >= 5) {', '    cost = 8;', '}', 'System.out.println(cost);'],
          bugLine: 3,
          fix: 'if (kg > 5) {',
          expect: '3',
          explain: '"More than 5" does not include 5 itself. `kg >= 5` is `true` for 5, but `kg > 5` is `false`, so the parcel keeps the price 3.',
        },
        {
          kind: 'mcq',
          prompt: 'In a class `Kite`, the method `high()` calls `height()`, another method of `Kite`. Why can it write just `height()`, with no object and no dot?',
          options: [
            { t: 'Inside a class, a method can call another method of the same object by its name', ok: true },
            { t: 'Because `height` is a field', why: 'A field is read without `()`. With `()` it is a method call.' },
            { t: 'It cannot. The program does not compile', why: 'This is allowed. The call works on the same object that `high()` was called on.' },
          ],
          explain: 'When `k.high()` runs and calls `height()`, Java uses the same object `k`. So no object and dot are needed inside the class.',
        },
        {
          kind: 'predict',
          prompt: 'Books with `300` pages or more are thick. What does this program print? Type the output.',
          code: ['int[] pages = {120, 300, 450, 90};', 'int thick = 0;', 'for (int p : pages) {', '    if (p >= 300) {', '        thick++;', '    }', '}', 'System.out.println(thick);'],
          answer: '2',
          explain: 'Only 300 and 450 pass the check `p >= 300`. 300 counts too, because of the `=`. So the counter goes up 2 times.',
        },
        {
          kind: 'fill',
          prompt: 'Complete `half()` so it uses `cm()` of the same object. The program should print `150`.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Rope r = new Rope(3);', '        System.out.println(r.half());', '    }', '}', 'class Rope {', '    int m;', '    Rope(int x) { m = x; }', '    int cm() { return m * 100; }', '    int half() { return ___() / 2; }', '}'],
          blanks: ['cm'],
          bank: ['cm', 'm', 'half'],
          output: '150',
          explain: '`cm()` gives back 3 * 100 = 300, and `half()` divides it by 2. `m` is a field, so it cannot be called with `()`.',
        },
        {
          kind: 'spot',
          prompt: 'A rug costs `3` coins for each square of its area. This program should print `18`, but it does not compile. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Rug r = new Rug(2, 3);', '        System.out.println(r.price());', '    }', '}', 'class Rug {', '    int w;', '    int h;', '    Rug(int a, int b) { w = a; h = b; }', '    int area() { return w * h; }', '    int price() { return area * 3; }', '}'],
          bugLine: 12,
          fix: '    int price() { return area() * 3; }',
          expect: '18',
          error: 'CompileError',
          explain: '`area` is a method, so a call needs `()`. Without them, Java looks for a field called `area`, and there is none.',
        },
        {
          kind: 'mcq',
          prompt: 'A shop rule says: from `5` items on, each item costs 2 coins less. Which condition fits the rule?',
          mono: true,
          options: [
            { t: 'items >= 5', ok: true },
            { t: 'items > 5', why: '"From 5 on" includes 5. `items > 5` is `false` for exactly 5 items.' },
            { t: 'items == 5', why: 'This is `true` only for exactly 5 items, not for 6 or more.' },
            { t: 'items <= 5', why: 'This is `true` for small numbers of items, which is the other way round.' },
          ],
          explain: '"From 5 on" means 5 or more, which is written `items >= 5`.',
        },
        {
          kind: 'predict',
          code: ['int points = 0;', 'for (int i = 1; i <= 4; i++) {', '    if (i % 2 == 0) {', '        points += 3;', '    } else {', '        points += 1;', '    }', '}', 'System.out.println(points);'],
          answer: '8',
          options: ['16', '4'],
          explain: 'Odd turns (1 and 3) add 1 and even turns (2 and 4) add 3: 1 + 3 + 1 + 3 is 8.',
        },
      ],
    },

    // ------------------------------------------------------------------ part 3
    {
      id: 'java-capstone-3',
      title: 'Build: a pet hotel, part 3',
      concept: 'finishing a program with text labels and a report',
      goals: [
        'Build a label for each guest with String methods',
        'Print a neat report with a title, one line per guest and a summary',
        'Follow how the parts of the complete program work together',
      ],
      steps: [
        {
          kind: 'teach',
          title: 'The project so far: the class',
          text: 'Welcome back for the last part. This is the class `Pet` from part 2. `longStay()` is `true` from 7 days on, and `bill()` uses it: long stays cost `8` coins a day, other stays `10`.\n\nThe next card shows `main`. In this lesson you add a label for each guest and turn the output into a finished report.',
          code: ['class Pet {', '    String name;', '    int days;', '    Pet(String n, int d) { name = n; days = d; }', '    boolean longStay() { return days >= 7; }', '    int bill() {', '        if (longStay()) {', '            return days * 8;', '        }', '        return days * 10;', '    }', '}'],
          norun: true,
        },
        {
          kind: 'mcq',
          prompt: 'With the class above, what does `bill()` give back for a guest who stays exactly `7` days?',
          options: [
            { t: '56', ok: true },
            { t: '70', why: '7 days is already a long stay, because `longStay()` checks `days >= 7`.' },
            { t: '49', why: 'That uses the 7 days as the price too. A long stay costs 8 coins a day, so 7 days cost 7 * 8.' },
          ],
          explain: '`days >= 7` is `true` for 7, so `bill()` returns 7 * 8, which is 56.',
        },
        {
          kind: 'teach',
          title: 'The project so far: main',
          text: 'This is the inside of `main` from part 2. It makes the list of guests, prints each name with its bill, and adds the bills up.\n\nThe output works, but it is not a report yet. A report needs a title, clear labels and a summary at the end.',
          code: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Milo", 3));', 'pets.add(new Pet("Luna", 8));', 'pets.add(new Pet("Biscuit", 5));', 'int total = 0;', 'for (Pet p : pets) {', '    System.out.print(p.name + ": ");', '    System.out.println(p.bill());', '    total += p.bill();', '}', 'System.out.println("Total: " + total);'],
          norun: true,
          output: ['Milo: 30', 'Luna: 64', 'Biscuit: 50', 'Total: 144'],
        },
        {
          kind: 'predict',
          code: ['String name = "Pepper";', 'System.out.println(name.toUpperCase());', 'System.out.println(name.length());'],
          answer: ['PEPPER', '6'],
          options: [['pepper', '6'], ['PEPPER', '5']],
          explain: '`toUpperCase()` gives back the name in capitals. `length()` counts the 6 letters of `Pepper`.',
        },
        {
          kind: 'teach',
          title: 'Step 1: a label for each guest',
          text: 'Each guest gets a label like `LUNA: 64 (long stay)`. The new method `tag()` goes inside the class `Pet`, below `bill()`. It builds the text step by step.\n\n`+=` works for text too: `t += ": " + bill();` joins more text to the end of `t`. The label uses `bill()` and `longStay()`, so the rule is written only once.',
          code: ['String tag() {', '    String t = name.toUpperCase();', '    t += ": " + bill();', '    if (longStay()) {', '        t += " (long stay)";', '    }', '    return t;', '}'],
          norun: true,
        },
        {
          kind: 'predict',
          prompt: 'These are the same steps as in `tag()`, with plain variables. What does this print? Type the output.',
          code: ['String name = "Rolo";', 'int bill = 40;', 'String t = name.toUpperCase();', 't += ": " + bill;', 'System.out.println(t);'],
          answer: 'ROLO: 40',
          explain: '`t` starts as `ROLO`. Then `+=` joins `: ` and the number 40 to the end of it.',
        },
        {
          kind: 'fill',
          prompt: 'Complete `tag()` so the name is in capitals and only long stays get the text ` (long stay)`.',
          code: ['String tag() {', '    String t = name.___();', '    t += ": " + bill();', '    if (___()) {', '        t += " (long stay)";', '    }', '    return t;', '}'],
          blanks: ['toUpperCase', 'longStay'],
          bank: ['toUpperCase', 'longStay', 'toLowerCase', 'bill', 'length'],
          norun: true,
          hints: [
            'One blank is a String method, and the other blank asks a question about the stay.',
            'The `if` needs a method that gives back `true` or `false`. The String method should make capital letters.',
          ],
          explain: '`toUpperCase()` makes `MILO` from `Milo`. `longStay()` gives back a boolean, so it fits in the `if`. `bill()` gives back a number, which cannot be a condition.',
        },
        {
          kind: 'teach',
          title: 'Step 2: the finished report',
          text: 'Now `main` prints a title, one label per guest, the number of guests and the total. `pets.size()` counts the guests. The loop prints `p.tag()`, so each object describes itself.\n\nThis is the complete inside of `main`. Together with the class `Pet` and its method `tag()`, it is the finished program.',
          code: ['ArrayList<Pet> pets = new ArrayList<>();', 'pets.add(new Pet("Milo", 3));', 'pets.add(new Pet("Luna", 8));', 'pets.add(new Pet("Biscuit", 5));', 'System.out.println("== Pet Hotel ==");', 'int total = 0;', 'for (Pet p : pets) {', '    System.out.println(p.tag());', '    total += p.bill();', '}', 'System.out.println("Guests: " + pets.size());', 'System.out.println("Total: " + total);'],
          norun: true,
          output: ['== Pet Hotel ==', 'MILO: 30', 'LUNA: 64 (long stay)', 'BISCUIT: 50', 'Guests: 3', 'Total: 144'],
        },
        {
          kind: 'order',
          prompt: 'The list `pets` already holds the guests. Put these lines of `main` in order so the program prints one label per guest and then the total.',
          lines: ['int total = 0;', 'for (Pet p : pets) {', '    System.out.println(p.tag());', '    total += p.bill();', '}', 'System.out.println("Total: " + total);'],
          alt: [[0, 1, 3, 2, 4, 5]],
          norun: true,
          hints: [
            'Think of the three parts again: what comes before the loop, what runs for every guest, and what comes after the loop.',
            'Two lines belong inside the loop: the label and the line that adds the bill. Their order inside the loop does not change the output.',
          ],
          explain: 'The total starts at 0 before the loop. For each guest, the loop prints the label and adds the bill. The total is printed once, after the loop.',
        },
        {
          kind: 'spot',
          prompt: 'This program should print `COCO: 20`, but it does not compile. Tap the line with the bug.',
          code: ['String name = "Coco";', 'String t = name.toUpperCase();', 't + ": " + 20;', 'System.out.println(t);'],
          bugLine: 3,
          fix: 't += ": " + 20;',
          expect: 'COCO: 20',
          error: 'CompileError',
          explain: '`t + ": " + 20` makes new text but does not store it anywhere, and Java does not allow that as a statement. `+=` joins the text and stores the result in `t`.',
        },
        {
          kind: 'mcq',
          prompt: 'The finished report has 3 guests. How many lines does it print in total?',
          options: [
            { t: '6', ok: true },
            { t: '3', why: 'There is one line per guest, but also the title before the loop and two summary lines after it.' },
            { t: '4', why: 'Count the summary too: `Guests: 3` and `Total: 144` are two separate lines.' },
            { t: '9', why: 'Only one line is printed for each guest. Adding the bill to `total` prints nothing.' },
          ],
          explain: 'One title line, three labels from the loop, and two summary lines: 1 + 3 + 2 is 6.',
        },
        {
          kind: 'mcq',
          prompt: 'The report shows the line `LUNA: 64 (long stay)`. Which code built this line?',
          options: [
            { t: '`tag()`, which called `bill()` and `longStay()` of the same object', ok: true },
            { t: 'Only `toUpperCase()`', why: '`toUpperCase()` made the capitals, but the price and the long stay text came from other methods.' },
            { t: 'The loop in `main` worked out 64 by itself', why: 'The loop only calls `p.tag()`. The price comes from `bill()` in the class.' },
          ],
          explain: '`tag()` made `LUNA` with `toUpperCase()`, added the price from `bill()`, and added the long stay text because `longStay()` was `true`.',
        },
      ],
      worked: {
        title: 'Worked example: a player badge',
        problem: 'A player called `Ada` has `120` points. Build the badge `ADA - 120`, and add ` (star)` when the points are `100` or more. Print the badge.',
        steps: [
          { label: 'Start the text', text: 'Begin with the name in capitals.', code: ['String player = "Ada";', 'int points = 120;', 'String badge = player.toUpperCase();'] },
          { label: 'Join the points', text: '`+=` joins more text to the end of the badge.', code: 'badge += " - " + points;' },
          { label: 'Add the extra text with a rule', text: 'Only players with 100 points or more get the star.', code: ['if (points >= 100) {', '    badge += " (star)";', '}'] },
          { label: 'Show the result', code: 'System.out.println(badge);' },
        ],
        code: ['String player = "Ada";', 'int points = 120;', 'String badge = player.toUpperCase();', 'badge += " - " + points;', 'if (points >= 100) {', '    badge += " (star)";', '}', 'System.out.println(badge);'],
        output: 'ADA - 120 (star)',
      },
      pool: [
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['String city = "Lima";', 'String label = city.substring(0, 2);', 'label = label.toUpperCase();', 'label += city.length();', 'System.out.println(label);'],
          answer: 'LI4',
          explain: '`substring(0, 2)` gives back `Li`, which becomes `LI`. Then `+=` joins the length of `Lima`, which is 4.',
        },
        {
          kind: 'predict',
          code: ['String order = "Tea";', 'order += " for ";', 'order += 2;', 'System.out.println(order);'],
          answer: 'Tea for 2',
          options: ['Tea', 'Tea for'],
          explain: 'Each `+=` joins more text to the end of `order` and stores the result back in `order`. The number 2 is joined as text.',
        },
        {
          kind: 'fill',
          prompt: 'Complete the code so it prints `OWEN: 15`.',
          code: ['String card = "Owen";', 'card ___ ": " + 15;', 'System.out.println(card.___());'],
          blanks: ['+=', 'toUpperCase'],
          bank: ['+=', 'toUpperCase', '=', 'toLowerCase', '+'],
          output: 'OWEN: 15',
          explain: '`+=` joins `: 15` to the end of `card`, and `toUpperCase()` gives the whole text back in capitals. With `=`, the name would be replaced.',
        },
        {
          kind: 'spot',
          prompt: 'This program should print `KAI!`, but it prints `Kai!`. Tap the line with the bug.',
          code: ['String hero = "Kai";', 'hero.toUpperCase();', 'System.out.println(hero + "!");'],
          bugLine: 2,
          fix: 'hero = hero.toUpperCase();',
          expect: 'KAI!',
          explain: '`toUpperCase()` gives back a new String and does not change `hero`. The result must be stored, for example back in `hero`.',
        },
        {
          kind: 'mcq',
          prompt: 'A class `Song` has a method `String card()` that builds a line like `ECHO (3 min)`. Why is this better than building the line in `main`?',
          options: [
            { t: 'The code is written once in the class, and every `Song` object can use it', ok: true },
            { t: 'Methods in a class run faster than code in `main`', why: 'Speed is not the reason. The point is that the code is written once and used by every object.' },
            { t: '`main` is not allowed to join Strings', why: '`main` can join Strings. It is just tidier to keep the label code in one place.' },
          ],
          explain: 'Each object can describe itself with `card()`. If the label ever changes, you change it in one place.',
        },
        {
          kind: 'predict',
          prompt: 'What does this program print? Type the output.',
          code: ['ArrayList<String> crew = new ArrayList<>();', 'crew.add("Ana");', 'crew.add("Ben");', 'crew.add("Cal");', 'System.out.println("== Crew ==");', 'for (String c : crew) {', '    System.out.println(c.charAt(0));', '}', 'System.out.println("Size: " + crew.size());'],
          answer: ['== Crew ==', 'A', 'B', 'C', 'Size: 3'],
          explain: 'The title is printed once, before the loop. The loop prints the first letter of each name. The size is printed once, after the loop.',
        },
        {
          kind: 'fill',
          prompt: 'Complete the class so `d.tag()` gives back the text `Bolt is 4`.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Dog d = new Dog("Bolt", 4);', '        System.out.println(d.tag());', '    }', '}', 'class Dog {', '    String name;', '    int age;', '    Dog(String n, int a) { name = n; age = a; }', '    ___ tag() {', '        return name + " is " + ___;', '    }', '}'],
          blanks: ['String', 'age'],
          bank: ['String', 'age', 'int', 'void', '"age"'],
          output: 'Bolt is 4',
          explain: '`tag()` gives back text, so its return type is `String`. `age` without quotes is the field, which holds 4. With quotes it would be the word age.',
        },
        {
          kind: 'spot',
          prompt: 'This program should print `Ball: 6`, but it prints `Ball: Ball`. Tap the line with the bug.',
          code: ['public class Main {', '    public static void main(String[] args) {', '        Toy t = new Toy("Ball", 6);', '        System.out.println(t.tag());', '    }', '}', 'class Toy {', '    String name;', '    int cost;', '    Toy(String n, int c) { name = n; cost = c; }', '    String tag() {', '        return name + ": " + name;', '    }', '}'],
          bugLine: 12,
          fix: '        return name + ": " + cost;',
          expect: 'Ball: 6',
          explain: 'The label should show the name and then the cost. The second part used the field `name` again instead of `cost`.',
        },
        {
          kind: 'mcq',
          prompt: 'A report adds up prices in a loop. Which line belongs **after** the loop?',
          mono: true,
          options: [
            { t: 'System.out.println("Total: " + total);', ok: true },
            { t: 'total += p.price();', why: 'This line must run for every item, so it goes inside the loop.' },
            { t: 'System.out.println(p.tag());', why: 'Each item gets its own label, so this line goes inside the loop.' },
          ],
          explain: 'The total is complete only when the loop has visited every item. So the print of the total comes after the loop.',
        },
        {
          kind: 'predict',
          code: ['int stars = 2;', 'String label = "Rating: ";', 'for (int i = 0; i < stars; i++) {', '    label += "*";', '}', 'if (stars < 3) {', '    label += " (ok)";', '}', 'System.out.println(label);'],
          answer: 'Rating: ** (ok)',
          options: ['Rating: **', 'Rating: *** (ok)'],
          explain: 'The loop runs 2 times and joins two stars. 2 is less than 3, so ` (ok)` is joined at the end too.',
        },
      ],
    },
  ],
};
