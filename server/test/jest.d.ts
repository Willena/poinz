/**
 * Typing of the custom jest matchers that are registered in test/unit/setup.ts
 */
declare namespace jest {
  // the type parameters must be identical to the ones of the original declaration in @types/jest
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface Matchers<R, T> {
    /**
     * Checks the events produced by the commandProcessor: number of events, their names (in order), correlationId, roomId and that the payload is an object.
     *
     * ```
     *  expect(producedEvents).toMatchEvents(commandId, roomId, 'eventNameOne', 'eventNameTwo');
     * ```
     */
    toMatchEvents(commandId: string, roomId: string, ...eventNames: string[]): R;
  }
}
