## Firmware for Micro-DO GPSDO

This is the application firmware for the MDO-1A GPSDO.

Hardware design: [MDO-1A GPSDO](https://github.com/ESS-1/gpsdo-hw/tree/master/gpsdo-mdo-1a).

### Usage

Power on the device with the GPS antenna connected. Wait for the OCXO warm-up countdown to finish and for the PPB value to approach zero; this can take quite a while. When it stabilizes within the lock threshold, the GPSDO is considered locked.

All setting changes made in the UI are stored in RAM only and are lost on reboot unless explicitly saved to EEPROM. Whenever a setting is modified, the Save icon on the main screen becomes active; select it and confirm to persist the current settings.

The current PWM value is not saved automatically. To store it as the startup value for the next boot, select `PWM:` (on the Main Screen or in the `All Settings` screen), press the encoder to copy the current value into the RAM settings, and then save the settings to EEPROM using the Save icon on the main screen.

Press and hold the encoder button before connecting USB power to enter bootloader mode. To reset device settings to defaults in RAM, connect USB power and then press and hold the encoder button while the application is booting.

### User Interface & Menu System

The UI is controlled with a single rotary encoder:
- Rotating the encoder moves the focus frame (light gray) between interactive elements on the current screen.
- Pressing the encoder activates buttons, links, checkboxes, and action items (such as `PWM:`).
- For editable settings (e.g., `Time Offset`, `Brightness`, `OUT1`/`OUT2`, `Baud Rate`, trend scales), pressing the encoder enters **edit (input capture) mode**, indicated by an orange frame. Rotating the encoder adjusts the value, and pressing again releases capture and applies the change in RAM (marking settings as unsaved).
  - `Brightness:` and `LCD VCOM` preview changes live while rotating and commit them to RAM on release.
  - ADC monitor calibration values (`Vref:`, `Vusb:`, `T OFS:`, `T SLP:`) apply immediately in RAM while rotating.
- Multi-page screens have `<` and `>` arrows and a page indicator (e.g., `1/4`) in the header, along with a Back button on the left.

Here is the screen and menu structure:

- **Main Screen**
  - Top bar:
    - `Menu` icon: opens the Main Menu
    - `Save` icon: inactive when there are no unsaved changes; click when active to save current RAM settings to EEPROM (confirmation prompt)
    - `GPS` indicator: satellite lock icon and number of satellites; click to open the `GPS` menu
    - `PPB` indicator: stability icon (green/yellow/red) and current mean PPB value; click to open the `PPB` menu
    - `USB` indicator: USB CDC status icon (connected / connected, but no PC software is running / not connected); click to show status details
  - Middle section:
    - Date and time (UTC shifted by `Time Offset:`): click to capture and edit `Time Offset:` (`-14` to `+14` hours)
    - PPS indicator & spinner: the green square flashes with incoming GPS PPS pulses; the spinner indicates that the device is actively running even when nothing else on the display is changing; click to open the `PPS` menu
    - Status icon (with warm-up countdown in seconds underneath during warm-up): indicates PLL errors, ADC monitor warnings, or OK; click to open the `Device Status` screen
    - `OUT1` drive strength (`2mA`/`4mA`/`6mA`/`8mA`) and frequency preset (uses PLL A, shared with the GPSDO control loop: `OFF`, `10-D` direct 10 MHz, or presets from `0.44` to `110` MHz)
    - `OUT2` drive strength (`2mA`/`4mA`/`6mA`/`8mA`) and frequency preset (uses PLL B: `OFF`, `10-DIRCT` direct 10 MHz, or `0.3` to `200` MHz)
    - `PWM:`: displays the current PWM value; click to apply it to the RAM settings (a message is shown). Wait until the PPB value stabilizes around `0` before applying and saving to EEPROM so that future power cycles start from this value.
  - Trend section:
    - `H:`: horizontal scale (`AUT`, `2m`, `5m`, `10m`, `20m`, `40m`, `1h`, `2h`). When set to `AUT`, it automatically adjusts to show available data.
    - `V:`: vertical scale (`AUT`, `2`, `5`, `10`, `20`, `50`, `100`, `200`, `500`, `1K` PPB). When set to `AUT`, it automatically adjusts to match the displayed trend values.
    - Trend graph: graphical bar representation of the absolute PPB trend over time (2-hour ring buffer at 1 s/sample) with time marks above
    - Scroll bar (bottom strip): click to capture and scroll through trend history by rotating the encoder; a green slider shows the viewport position when scrolled back

- **Device Status Screen** (opened from the status icon on the Main Screen)
  - `PLL:`: overall PLL status (`No Errors`, `Loss of Lock`, or `General Error`) and individual lock status for PLL `1:` (PLL A) and `2:` (PLL B)
  - `Vusb:`: measured USB voltage and status (`OK`, `Low`, `High`; normal range `4.5–5.5 V`); click to open the `Vusb` live graph
  - `Vdd:`: measured MCU supply voltage and status (`OK`, `Low`, `High`; normal range `3.0–3.6 V`); click to open the `Vdd` live graph
  - `Temp:`: measured MCU temperature and status (`OK` or `Overheat` above `70 °C`; calibration is required for accurate temperature readings); click to open the `Temp` live graph
  - Shows `OCXO Warming Up...` while OCXO warm-up is in progress

- **Main Menu** (4 pages)
  - Page `1/4`:
    - `Brightness:`: display backlight brightness (`5%–100%`, step `5%`)
    - `Uptime:`: number of seconds elapsed since the last boot
    - `EEPROM Writes:`: total number of times settings have been saved to EEPROM (minimum endurance: `10 000` writes)
    - `> Update Firmware...`: opens the Update Firmware screen (QR code to download firmware and `> Boot Mode` button)
  - Page `2/4`:
    - `Vusb:`: measured USB voltage; click to open the `Vusb` live graph
    - `Vdd (3.3V):`: measured MCU supply voltage; click to open the `Vdd` live graph
    - `MCU Temp.:`: measured MCU temperature (calibration is required for accurate temperature readings); click to open the `Temp` live graph
    - `> Calibrate...`: opens the ADC Monitor Calibration screen
  - Page `3/4`:
    - `> Adjust LCD VCOM...`: opens the LCD VCOM adjustment screen (checkerboard pattern; brightness is temporarily set to `100%` while adjusting; the default value is highlighted in blue)
    - `> LCD Gamma Test`: displays a full-screen grayscale and color gradient test pattern; click to exit
    - `> All Settings...`: opens the 5-page `Settings` menu containing all editable settings in one place
    - `> Restore Defaults`: prompts to reset device settings to defaults in RAM (does not reset `EEPROM Writes` or calibration); save from the Main Screen to keep changes
    - `> Debug...`: opens the `Debug` screen
  - Page `4/4`:
    - `Model:`: hardware board model
    - `S/N:`: device serial number (from the MCU unique ID)
    - `FW Version:`: current firmware version
    - `Bootloader:`: installed bootloader version
    - `MCU Flash:`: MCU flash memory size in KB

- **Calibration Screen** (ADC monitor calibration)
  - `Vref:`: internal bandgap voltage adjustment (`-50` to `70` mV, relative to `1200` mV)
  - `Vusb:`: USB voltage divider ratio adjustment (`-50` to `50` ‰, relative to `2.000`)
  - `T OFS:`: MCU temperature sensor V25 offset adjustment (`-120` to `120` mV, relative to `1430` mV)
  - `T SLP:`: MCU temperature sensor slope adjustment (`-40` to `40` µV/dK, relative to `430` µV/dK)
  - Live measurement readout for the currently focused calibration parameter
  - `> Reset Calibration`: prompts to reset ADC monitor calibration adjustments to defaults in RAM; save from the Main Screen to keep changes

- **GPS Menu** (3 pages)
  - Page `1/3`:
    - `Latitude:`: GPS detected latitude in decimal degrees, followed by degrees/decimal minutes (`dd° mm.mmmm' N/S`)
    - `Longitude:`: GPS detected longitude in decimal degrees, followed by degrees/decimal minutes (`ddd° mm.mmmm' E/W`)
    - `Altitude:`: GPS detected MSL altitude (in meters)
  - Page `2/3`:
    - `Locator:`: IARU Locator for the current GPS position
    - `HDOP:`: current Horizontal Dilution Of Precision value
    - `Geoid Sep.:`: Geoid-to-ellipsoid separation (in meters)
    - `> World Map`: full-screen world map with a crosshair marker at the current GPS position; click to exit
  - Page `3/3`:
    - `Module:`: GPS module model (`ATGM336H`, `NEO-6..8`, `NEO-M9`, `Allystar`, `Generic`)
    - `Baud Rate:`: sets the GPS UART communication baud rate (`9600–115200` for `ATGM336H` and `NEO-6..8`; up to `921600` for `NEO-M9`, `Allystar`, and `Generic`). For all supported modules except `Generic` (unknown), the firmware also sends a model-specific command to change the module's baud rate.
    - `GGA Frames:`: the number of GGA frames received from the GPS module since last boot
    - `GPS Err/GPS OVF/PC OVF`: total counts of `<Invalid GPS Frames>/<GPS FIFO Overflows>/<PC Comm. Port FIFO Overflows>`; click for a legend message box

- **PPB Menu** (2 pages)
  - Page `1/2`:
    - `Mean PPB:`: the mean PPB value (running average over 128 seconds); click to open the `M PPB` live graph
    - `Inst. PPB:`: last calculated instant PPB value; click to open the `I PPB` live graph
    - `Core Freq.:`: the measured current MCU frequency in Hz (based on the number of ticks counted between two GPS PPS pulses; should be around `72 000 000` for 72 MHz); click to open the `Freq.` error live graph
    - `PPS Error:`: the gap in milliseconds between GPS PPS reference and MCU calculated PPS (should be `0`); click to open the `PPS` error live graph
    - `PWM/Corr.:`: the current PWM value and the last correction applied to PWM (displays `WARMUP` during warm-up); click to open the `Corr.` live graph
  - Page `2/2`:
    - `OCXO:`: sets the OCXO model installed on your GPSDO (`ISOTEMP`, `OX256B`, or `Unknown`). Changing it resets `Warm-Up Time:` to the model's default (`120 s` for `ISOTEMP`/`Unknown`, `150 s` for `OX256B`).
    - `Warm-Up Time:`: warm-up duration in seconds (`0–1800 s`; time to wait after boot to let the OCXO warm up before starting PWM correction)
    - `PPB Lock Thr.:`: PPB threshold (`0.00–10.00`, step `0.05`, default `0.50`) within which the GPSDO is considered locked
    - `Algorithm:`: selects the algorithm used to adjust PWM value (changing it resets `Corr. Factor:` to the algorithm's default):
      - `Eric H`: based on PPB value rather than frequency error (uses 128 s rolling average rather than instant values)
      - `Eric H+` (default): `Eric H` algorithm modified for control loop overshoot suppression
      - `Dankar`: original code from Dankar using square value of instant frequency error as PWM correction
      - `Fredzo`: same logic as Dankar's, but with faster correction when the frequency error is >= 2
    - `Corr. Factor:`: adjusts the responsiveness of the correction algorithm:
      - For `Eric H` and `Eric H+`, range is `10–600` (step `10`, default `300`); increasing it slows down PWM adjustment
      - For `Dankar` and `Fredzo`, range is `1–60` (step `1`, default `10`); a value below `10` slows down PWM adjustment, and a value above `10` speeds it up

- **PPS Menu** (2 pages)
  This menu is dedicated to the [MCU controlled PPS output](#mcu-controlled-pps-output).
  - Page `1/2`:
    - `Shift:`: the shift between MCU PPS output and GPS PPS output in clock cycles
    - Shift in milliseconds (displayed on the row below `Shift:`, to `0.0001 ms`)
    - `Sync. Count:`: the number of times the MCU PPS output has been re-synced to the GPS PPS output
    - `Force Sync.`: button to force the MCU-controlled PPS output to synchronize with the GPS PPS output (inactive while a sync is pending)
  - Page `2/2`:
    - `Sync. on PPB Lock:`: checkbox; when enabled, automatically resynchronizes the MCU-controlled PPS output to the GPS PPS output once per session when the GPSDO locks
    - `Auto Sync.:`: checkbox; when enabled, the MCU PPS output is resynced if it deviates from the GPS PPS output by more than `Thr.:` clock cycles for longer than `Delay:` seconds
    - `Delay:`: synchronization delay in seconds (`0–950000 s`, adaptive step; editable when `Auto Sync.:` is enabled)
    - `Thr.:`: synchronization threshold in clock cycles (`0–950000000`, adaptive step; editable when `Auto Sync.:` is enabled)

- **Settings (`All Settings`) Menu** (5 pages)
  Consolidates editable settings from other screens:
  - Page `1/5`: `Brightness:`, `Module:`, `Baud Rate:`, date/time (`Time Offset:`), `PWM:`
  - Page `2/5`: `OCXO:`, `Warm-Up Time:`, `PPB Lock Thr.:`, `Algorithm:`, `Corr. Factor:`
  - Page `3/5`: `Sync. on PPB Lock:`, `Auto Sync.:`, `Delay:`, `Thr.:`
  - Page `4/5`: trend scales (`H:` and `V:`), `OUT1` drive strength & frequency, `OUT2` drive strength & frequency, `> Adjust LCD VCOM...`
  - Page `5/5`: ADC monitor calibration (`Vref:`, `Vusb:`, `T OFS:`, `T SLP:`), live readout, and `> Reset Calibration`

- **Debug Screen**
  - `Performance Timer`: checkbox (RAM-only, not saved); displays UI loop duration over 1000 iterations (in ms) in the top-left corner
  - `Manual PWM Control`: checkbox (RAM-only, not saved); disables automatic PWM correction
  - `PWM:`: displays the current PWM value; click to apply it to the RAM settings
  - `±1`, `±50`, `±1000`: capture to adjust the PWM register (`TIM1->CCR2`) directly by the corresponding step
  - `Mean PPB:` / `Inst. PPB:`: live readouts; click to open the corresponding graph

- **Live Graphs**
  Clicking supported readouts opens a real-time scrolling chart (`Vusb`, `Vdd`, `Temp`, `M PPB`, `I PPB`, `Freq.`, `PPS`, `Corr.`). Traces turn red when values are out of range. Click the encoder to return to the previous screen.

#### GPSDO Lock

Once 128 samples have been collected after warm-up, the GPSDO stability indicator on the Main Screen reflects the absolute mean PPB value relative to `PPB Lock Thr.`:
- **Stable (locked, green icon)**: `|mean PPB| <= PPB Lock Thr.`
- **Marginal (yellow icon)**: `PPB Lock Thr. < |mean PPB| < 5 × PPB Lock Thr.`
- **Unstable (red icon)**: otherwise, or while collecting the first 128 samples

### Flashing the firmware

To enter UF2 firmware update (bootloader) mode, either open `Menu` → `> Update Firmware...` (which also displays a firmware download QR code) and select `> Boot Mode`, or connect the GPSDO to a USB port while holding down the encoder button.

Once in bootloader mode, the device appears as a USB drive. Copy the new firmware UF2 file to the drive to complete the update.

If the device has only the bootloader installed, or if the application firmware is corrupted, it will automatically enter bootloader mode.

### Troubleshooting

#### No time on the display

If `--:--:--` is shown instead of the current time on the Main Screen while the PPS indicator (green square on the screen) is flashing, it most likely is because the UART communication between the MCU and the GPS module is broken (wrong baud rate). If the time is displayed only after a GPS fix is acquired, the CR2032 backup battery may be dead.

To fix a baud rate mismatch, try different baud rates in the `GPS` menu (page `3/3`) until communication with the GPS module is restored. Once working, it is recommended to set the baud rate to `9600` and save it to the GPS module's flash using [GPSDO Monitor](#gpsdo-monitor). After that, you can select the desired baud rate in the device's `GPS` menu (and save the settings to EEPROM) — the firmware automatically sends a command to switch the GPS module to the configured baud rate on startup. Because these commands are module-specific, make sure `Module:` is set correctly. If you plan to enable binary messages and use [GPSDO Monitor](#gpsdo-monitor), a baud rate of `57600` is recommended.

### Hardware Extensions

#### MCU controlled PPS Output

An MCU-controlled PPS output is provided on pin `PB1`. It outputs a 100 ms pulse every second, based on the device's clock. This output is available after boot, even if the GPS module is not yet locked or if the GPS antenna is not connected.

If `Auto Sync.` is enabled in the `PPS` menu, the deviation between the MCU-controlled PPS output and the GPS PPS output is monitored, and the MCU-controlled PPS output is resynchronized if it deviates by at least `Thr.:` clock cycles for longer than `Delay:` seconds.

If `Sync. on PPB Lock:` is enabled in the `PPS` menu, the MCU-controlled PPS output is also automatically resynchronized once per session when the GPSDO locks.

The dedicated `PPS` menu allows monitoring the deviation between the MCU-controlled PPS output and the GPS PPS output and configuring synchronization:
- `Shift:` shows the shift between MCU PPS output and GPS PPS output in clock cycles (with the equivalent value in milliseconds below)
- `Sync. Count:` shows the number of times the MCU PPS output has been re-synced to the GPS PPS output
- `Force Sync.` can be used to force the MCU-controlled PPS output to synchronize with the GPS PPS output
- `Sync. on PPB Lock:` enables one-time resynchronization on GPSDO lock
- `Auto Sync.:` enables automatic deviation-based resynchronization
- `Delay:` sets the synchronization delay (in seconds)
- `Thr.:` sets the synchronization threshold (in clock cycles)

#### GPS UART Passthrough

GPS UART passthrough is available through USB CDC. This bidirectional connection lets a computer communicate with the GPS module using [GPSDO Monitor](#gpsdo-monitor) or configure it with the GPS module manufacturer's software.

#### GPS Lock and GPSDO Lock Outputs

Pins `PA0` and `PA1` can be used to drive LEDs showing GPS Lock and GPSDO Lock status.

`PA0` will be pulled low as soon as the GPS module is locked and `PA1` will be pulled low when PPB mean value goes above the set threshold.

### GPSDO Monitor

GPSDO Monitor is now maintained in a separate repository: [https://github.com/ESS-1/gpsdo-monitor](https://github.com/ESS-1/gpsdo-monitor). You can download and run it locally, or use the [web version](https://ess-1.github.io/gpsdo-monitor/).

### Theory of operation

The device is based on an STM32F103CBT6 MCU and uses an MS5351M clock generator. One of the MS5351M's three outputs is connected to the MCU's `OSC_IN`; the other two outputs are available. The Bluepill board's crystal and capacitors must be removed.

The GPS module is an [ATGM336H](./doc/2501061039_ZHONGKEWEI-ATGM336H-5N31_C90770.pdf), which communicates with the Bluepill through UART3 using the [NMEA protocol](./doc/NMEA_Reference_Manual-Rev2.1-Dec07.pdf).

- The PPS is connected to the CH1 input on TIM1.
- The VCO is controlled via PWM from CH2 of TIM1. The PWM signal is sent to a low-pass filter, giving a DC voltage.

The MCU's PLL increases the clock to 72 MHz, and TIM1 is then set up to count the internal 72 MHz clock, gated by the PPS pulse from the GPS module. This means it continually counts how many clock cycles pass between PPS pulses. This count is then used to adjust the VCO.

The VCO is adjusted based on the error detected between two pulses. If 72,000,001 clock cycles are counted between PPS pulses, the oscillator is running slightly fast, so the firmware lowers the VCO control voltage to nudge its frequency toward 72 MHz. Because the adjustments are small and the counter is always running, the error averages out over time. If the frequency is 72,000,000.01 Hz, one extra clock cycle will be counted every 100 seconds, causing a small adjustment (the smallest possible adjustment).

The displayed PPB error is a long-running average. It counts the number of clock ticks over 128 seconds and compares it with the expected value (`128 * SYSCLK`).

### Building

#### Linux / OSX

Install the build dependencies: `git`, CMake, Ninja, Python, `arm-none-eabi-gcc`, and `arm-none-eabi-binutils`. Clone the repository with its submodules, then configure and build with the `MinSizeRel` preset:

```sh
git clone --recurse-submodules https://github.com/ESS-1/gpsdo-fw-mdo-1a.git
cd gpsdo-fw-mdo-1a
cmake --preset MinSizeRel
cmake --build --preset MinSizeRel
```

The Bluepill can be flashed in multiple ways; consult the Bluepill documentation for details. An OpenOCD configuration for connecting to the device via SWD using a J-Link adapter is included.

#### Windows

Install [MSYS2](https://www.msys2.org/), open the **UCRT64** shell, and update the package database and installed packages with `pacman -Syu`. If MSYS2 asks you to close the terminal, reopen the UCRT64 shell and repeat the update command.

Install the build dependencies used by CI:

```sh
pacman -S --needed git mingw-w64-ucrt-x86_64-cmake mingw-w64-ucrt-x86_64-ninja mingw-w64-ucrt-x86_64-python mingw-w64-ucrt-x86_64-arm-none-eabi-gcc mingw-w64-ucrt-x86_64-arm-none-eabi-binutils
```

Clone the repository with its submodules, then configure and build using CMake:

```sh
git clone --recurse-submodules https://github.com/ESS-1/gpsdo-fw-mdo-1a.git
cd gpsdo-fw-mdo-1a
cmake --preset MinSizeRel
cmake --build --preset MinSizeRel
```
