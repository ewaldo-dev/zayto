/** Clock and time zone of the disposable emulator, plus local time helpers for scenarios. */

export const TEST_TIME_ZONE = "Europe/Amsterdam";

function offsetMsAt(epochMs, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(epochMs));
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  const localAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second")
  );
  return localAsUtc - Math.floor(epochMs / 1000) * 1000;
}

/** Epoch of a wall clock time such as "2027-03-24 20:30" in `timeZone`. */
export function toEpochMs(local, timeZone = TEST_TIME_ZONE) {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new Error(`Expected "YYYY-MM-DD HH:MM", got "${local}".`);
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  // The second pass uses the offset of the result itself, which differs around a clock change.
  const guess = asUtc - offsetMsAt(asUtc, timeZone);
  return asUtc - offsetMsAt(guess, timeZone);
}

/** Epochs of `count` consecutive days (or every `stepDays`) at the same wall clock time. */
export function dailyEpochs(firstLocal, count, { timeZone = TEST_TIME_ZONE, stepDays = 1 } = {}) {
  const [date, time] = firstLocal.split(" ");
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + index * stepDays);
    return toEpochMs(`${day.toISOString().slice(0, 10)} ${time}`, timeZone);
  });
}

export function createDeviceClock(device) {
  const nowMs = () => Number(device.shell("date +%s")) * 1000;
  const setEpoch = (epochMs) => {
    device.shell(`cmd alarm set-time ${epochMs}`);
    const drift = Math.abs(nowMs() - epochMs);
    if (drift > 30000) throw new Error(`The emulator clock is ${drift} ms off after setting it.`);
  };
  const setTimeZone = (timeZone) => {
    device.shell(`cmd alarm set-timezone ${timeZone}`);
    const actual = device.shell("getprop persist.sys.timezone");
    if (actual !== timeZone) throw new Error(`Time zone is ${actual}, expected ${timeZone}.`);
  };
  return {
    nowMs,
    setEpoch,
    setTimeZone,
    /** Stops automatic time, so the emulator keeps the time of the scenario. */
    freeze() {
      device.shell("settings put global auto_time 0");
      device.shell("settings put global auto_time_zone 0");
    },
    set(local, timeZone = TEST_TIME_ZONE) {
      setTimeZone(timeZone);
      setEpoch(toEpochMs(local, timeZone));
    },
    restore() {
      setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      setEpoch(Date.now());
      device.shell("settings put global auto_time_zone 1");
      device.shell("settings put global auto_time 1");
    },
  };
}
