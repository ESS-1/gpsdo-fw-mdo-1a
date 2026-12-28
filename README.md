## Firmware for Micro-DO GPSDO

This is the application firmware for the MDO-1A GPSDO.

Hardware design: [MDO-1A GPSDO](https://github.com/ESS-1/gpsdo-hw/tree/master/gpsdo-mdo-1a).

### Usage

Power on the device with the GPS antenna connected. Wait for the PPB value to approach zero; this can take quite a while. When it stabilizes near zero, the GPSDO is considered locked, and it automatically applies the current PWM value to the settings.

This PWM value will then be used on the next boot as a startup value.

The current PWM value can also be manually applied to the settings by going to the `PWM` menu and pressing the encoder twice (a message will be shown after the first press).

### Menu system

Moving from one menu item to another is done by turning the rotary encoder, and entering a given menu (when applicable) is done by pressing the encoder.

Here is the menu tree:
- `Main Screen`: displays the number of detected satellites, the PPB value and the current time read from GPS frame
- `Date Screen`: displays the number of detected satellites, the PPB value and the current date read from GPS frame
- `Date-time Screen`: displays the number of detected satellites, the PPB value and the current time or date (changes every 5 seconds)
- `Trend Menu`: displays the number of detected satellites, the current PPB value and a graphical representation of the PPB trend over time
  - `Trend Main Screen`: same as above, press the encoder to enter navigation mode (scroll trend data over time by rotating the encoder)
  - `Auto vertical scale`: press to set the auto-vertical-scale status (when set to `ON`, vertical scale will be automatically adjusted to match the displayed trend values)
  - `Auto horizontal scale`: press to set the auto-horizontal-scale status (when set to `ON`, horizontal scale will be automatically adjusted to show available data)
  - `Vertical scale`: shows the current vertical scale (value of the max PPB in the graph), if auto-vertical-scale is off, press the encoder to set the vertical scale value
  - `Horizontal scale`: shows the current horizontal scale (number of seconds represented by a point in the trend graph), if auto-horizontal-scale is off, press the encoder to set the horizontal scale value
  - `Exit`: press to exit the Trend sub-menu
- `PPB Menu`: displays current PPB value
  - `Mean value`: the mean PPB value (running average over 128 seconds)
  - `Instant value`: last calculated PPB value
  - `Frequency`: the measured current MCU frequency (based on the number of ticks counted between two GPS PPS pulses; it should be around 72 000 000 for 72 MHz)
  - `Error`: the last measured frequency error (in Hz)
  - `Correction`: the last correction applied to PWM value
  - `PWM`: the current PWM value
  - `OCXO model`: press to set the OCXO model installed on your GPSDO to ISOTEMP or OX256B (this will adjust warmup time and default PWM value)
  - `Warm-up duration`: press to set the warmup duration in seconds (time to wait after boot to let the OCXO warm up before starting PWM correction)
  - `Algorithm selection`: press to select the algorithm used to adjust PWM value; there are 4 available algorithms:
      - `Eric-H`: Based on ppm value rather than frequency error (uses 128s rolling average rather than instant values)
      - `Eric-H+` (default): Eric-H algorithm modified for control loop overshoot suppression
      - `Dankar`: Original code from Dankar using square value of instant frequency error as PWM correction
      - `Fredzo`: Same logic as Dankar's, but with faster correction when the frequency error is >= 2
  - `Correction factor`: press to adjust the responsiveness of the correction algorithm:
      - For `Eric-H` and `Eric-H+` algorithms, the default correction factor is 300, increasing it will slow down the PWM adjustment
      - For `Dankar` and `Fredzo` algorithms, the default correction factor is 10; a value below 10 will slow down PWM adjustment, and a value above 10 will speed it up
  - `Millis`: the gap in milliseconds between GPS PPS reference and MCU calculated PPS (should be 0)
  - `PWM auto store`: press to set the PWM auto-store status (when set to `ON`, PWM value will be applied to the settings the first time PPB mean value reaches 0)
  - `PPS auto resync`: press to set the PPS auto-sync status (when set to `ON`, the MCU-controlled PPS output will automatically be resynchronized to the GPS PPS output the first time the mean PPB value reaches 0)
  - `PPB Lock Threshold`: press to set the PPB threshold value above which GPSDO is considered locked
  - `Exit`: press to exit the PPB sub-menu
- `PWM Screen`: the current PWM value, press the encoder twice to apply this value to the settings
- `GPS Menu`: displays the number of detected satellites and the current GPS time
  - `Time`: the current GPS time
  - `Latitude`: the GPS detected latitude (format: ddmm(.)mmmm)
  - `Longitude`: the GPS detected longitude (format: ddmm(.)mmmm)
  - `Latitude decimal`: the GPS detected latitude in decimal format
  - `Longitude decimal`: the GPS detected longitude in decimal format
  - `Locator`: the IARU Locator for the current GPS position
  - `Altitude`: the GPS detected altitude (in meters)
  - `Geoid`: the Geoid-to-ellipsoid separation (in meters)
  - `Sat. #`: the number of satellites
  - `HDOP`: the current Horizontal Dilution Of Precision value
  - `GPS BR`: sets the GPS UART communication baud rate. For ATGM336H, u-blox NEO-6/7/8, NEO-M9N, and Allystar modules, the firmware also sends a model-specific command to change the module's baud rate.
  - `GPS Err`: the total counts of invalid GPS frames and FIFO buffer overflows, in the following format: &lt;Invalid GPS Frames&gt;/&lt;GPS FIFO Overflows&gt;/&lt;PC Comm. Port FIFO Overflows&gt;
  - `Time Zone offset`: sets the number of hours (-14/+14) to shift the displayed time from UTC to match local time
  - `Date Format`: sets the date format (either `dd/mm/yy` (default value), `mm/dd/yy`, `yy/mm/dd`, `dd.mm.yy` or `yy-mm-dd`)
  - `Model`: displays the detected GPS module model, press to manually set the GPS module model
  - `Frame`: displays the first characters of the last frame received from the GPS module
  - `Exit`: press to exit the GPS sub-menu
- `Uptime Screen`: displays the number of seconds elapsed since the last boot
- `GGA Frames Screen`: the number of GGA frames received from the GPS module since last boot
- `Contrast Screen`: press the encoder to change the contrast value by turning the rotary encoder; press again to exit (when editing the contrast value, `?` is displayed after it)
- `PPS Menu`: This menu is dedicated to the [MCU controlled PPS output](#mcu-controlled-pps-output); it shows the number of times the MCU PPS Output has been synced (top left) and the shift with GPS PPS output in clock cycles (bottom)
  - `Shift`: the shift between MCU PPS output and GPS PPS output in clock cycles
  - `Shift milliseconds`: the shift between MCU PPS output and GPS PPS output in milliseconds
  - `Sync Count`: the number of times the MCU PPS output has been re-synced to the GPS PPS output
  - `Sync.`: press to set the synchronization activation status (when set to `ON` the MCU PPS Output will be resynced if it deviates from the GPS PPS output of more than `threshold` clock cycles during more than `delay` seconds)
  - `Delay`: press to set the MCU PPS output synchronization delay (in seconds)
  - `Threshold`: press to set the MCU PPS output synchronization threshold (in clock cycles)
  - `Force Sync`: press to force the MCU-controlled PPS output to be synchronized with the GPS PPS output
  - `Exit`: press to exit the PPS sub-menu
- `Save Settings`: press the encoder twice to store the current settings permanently in flash memory.
- `Version Screen`: shows the current firmware version

#### Main screen
The top-left corner of the `Main Screen` contains an indicator for PPS pulses. Next to it is the current number of satellites used by the GPS module. To its right is the current measured PPB error.
Bottom line is the current UTC time from GPS module.

#### Trend screen
The top-left corner of the `Trend Screen` contains an indicator for PPS pulses (using default characters from the LCD driver; custom characters are used for the graphical trend display).
Next to that is the current number of satellites used by the GPS module. To the right of that is the current measured PPB error.
Bottom line is a graphical representation of the PPB trend over time.

Trend menu gives access to trend navigation, and scale settings:

#### GPSDO Lock
The GPSDO is considered locked when the mean PPB value (running average over 128 seconds) exceeds the `PPB Lock Threshold` setting in the `PPB` menu.

### Flashing the firmware

Connect the GPSDO to a USB port while holding down the encoder. The device will enter UF2 firmware update mode and appear as a USB drive. Copy the new firmware UF2 file to the drive to complete the update.

If the device has only the bootloader installed, or if the application firmware is corrupted, it will automatically enter bootloader mode.

### Troubleshooting

#### No time on the display
If the current time is not displayed on the main screen, it most likely is because the UART communication between the Bluepill board and the GPS module is broken.

To fix that, try different baud rates in the GPS menu until communication with the GPS module is restored.

### Hardware Extensions

#### MCU controlled PPS Output
An MCU-controlled PPS output has been added on pin PB1. It outputs a 100 ms pulse every second, based on the Bluepill board's clock.
This output, compared to the PPS output of the original design, is available after boot, even if the GPS module is not yet locked or if the GPS antenna is not connected.

If `Sync` mode is on, the MCU-controlled PPS output will be synchronized to the GPS PPS output as soon as the GPS module gets a fix. The deviation between the two PPS outputs will then be monitored, and the MCU-controlled PPS output will be resynchronized if it deviates by more than `threshold` clock cycles for longer than `delay` seconds.

If `PPS auto resync` is set to `ON` in the `PPB` menu, the MCU-controlled PPS output will also be automatically resynchronized to the GPS PPS output the first time the mean PPB value reaches 0.

The dedicated `PPS` menu allows monitoring the deviation between the MCU controlled PPS output and the GPS PPS output and setting the synchronization parameters:
  - The `Shift` entry shows the shift between MCU PPS output and GPS PPS output in clock cycles
  - The `Shift milliseconds` entry shows the shift between MCU PPS output and GPS PPS output in milliseconds
  - The `Sync Count` entry shows the number of times the MCU PPS output has been re-synced to the GPS PPS output
  - The `Sync.` entry sets the synchronization activation status (when set to `ON` the MCU PPS Output will be resynced if it deviates from the GPS PPS output of more than `threshold` clock cycles during more than `delay` seconds)
  - The `Delay` entry sets the MCU PPS output synchronization delay (in seconds)
  - The `Threshold` entry sets the MCU PPS output synchronization threshold (in clock cycles)
  - The `Force Sync` entry can be used to force the MCU-controlled PPS output to be synchronized with the GPS PPS output

#### GPS UART Passthrough

GPS UART passthrough is available through USB CDC. This bidirectional connection lets a computer communicate with the GPS module using [GPSDO Monitor](#gpsdo-monitor) or configure it with the GPS module manufacturer's software.

#### GPS Lock and GPSDO Lock Outputs

Pins `PA0` and `PA1` can be used to drive LEDs showing GPS Lock and GPSDO Lock status.

`PA0` will be pulled low as soon as the GPS module is locked and `PA1` will be pulled low when PPB mean value goes above the set threshold.

### GPSDO Monitor

[GPSDO Monitor](https://github.com/ESS-1/gpsdo-monitor) is now maintained in a separate repository. You can download and run it locally, or use the [web version](https://ess-1.github.io/gpsdo-monitor/).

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
