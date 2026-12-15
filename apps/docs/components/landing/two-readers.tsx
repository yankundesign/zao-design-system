import { componentUsage } from '../component-definitions';
import { LinkedReaders } from './linked-readers';

/** Section 4: the same Button for a person, and the rules an agent reads for it. */
export function TwoReaders() {
  // The first two rules describe what the card shows: emphasis and a label that names the result.
  const rules = componentUsage('button').slice(0, 2);

  return (
    <section
      aria-labelledby="landing-readers-heading"
      data-landing-section="readers"
      className="landing-section flex flex-col gap-6"
    >
      <div className="flex max-w-2xl flex-col gap-3">
        <h2 id="landing-readers-heading" className="type-display">
          Written for two readers.
        </h2>
        <p className="type-body text-muted text-pretty">
          People see the result. Agents read the rule behind it, with its reason.
        </p>
      </div>

      <LinkedReaders rules={rules} />
    </section>
  );
}
