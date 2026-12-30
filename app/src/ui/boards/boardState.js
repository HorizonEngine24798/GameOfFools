// Keep pending UI choices with their table. Examples and previews use their own state.
export function createBoardState(createDefaults) {
  const values = new WeakMap();
  return (container, context) => {
    const key = context.stateKey || container;
    if (!values.has(key)) values.set(key, createDefaults());
    return values.get(key);
  };
}
