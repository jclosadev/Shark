using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Windows.Interop;
using Microsoft.Win32;
using Forms=System.Windows.Forms;

internal static class SharkSetup {
 static Window window; static bool installing,done; static string destination; static string[] arguments;
 static T Find<T>(string name) where T:class {return window.FindName(name) as T;}
 static Stream Resource(string name){var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(name);if(stream==null)throw new IOException("Falta un archivo del instalador.");return stream;}
 static string TextResource(string name){using(var reader=new StreamReader(Resource(name)))return reader.ReadToEnd().Trim();}
 static string Hash(Stream stream){using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();}
 static string ValidateDestination(string directory){var full=Path.GetFullPath(directory);if(!Path.IsPathRooted(directory)||full.Length<=Path.GetPathRoot(full).Length||full.IndexOfAny(new[]{'"','\r','\n'})>=0)throw new IOException("Elige una carpeta válida para Shark.");return full;}
 static string ExistingDestination(){
  using(var uninstall=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))if(uninstall!=null)foreach(var name in uninstall.GetSubKeyNames())using(var key=uninstall.OpenSubKey(name)){if(key!=null&&String.Equals(key.GetValue("DisplayName") as string,"Shark",StringComparison.OrdinalIgnoreCase)){var dir=key.GetValue("InstallLocation") as string;if(!String.IsNullOrEmpty(dir))try{return ValidateDestination(dir);}catch{}}}
  return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Shark");
 }
 [STAThread] static int Main(string[] args){
  arguments=args;bool created;using(var mutex=new Mutex(true,@"Local\SharkSetup",out created)){
   if(!created)return 0;
   try{
    if(args.Contains("--verify-payload")){using(var stream=Resource("Payload"))if(Hash(stream)!=TextResource("PayloadHash"))return 1;return 0;}
    RenderOptions.ProcessRenderMode=RenderMode.SoftwareOnly;var app=new Application();using(var stream=Resource("Layout"))window=(Window)XamlReader.Load(stream);
    using(var stream=Resource("Logo")){var image=new BitmapImage();image.BeginInit();image.CacheOption=BitmapCacheOption.OnLoad;image.StreamSource=stream;image.EndInit();Find<Image>("Logo").Source=image;window.Icon=image;}
    destination=ExistingDestination();Find<TextBlock>("Destination").Text=destination;Find<TextBlock>("Version").Text="Shark "+TextResource("Version")+" · Windows";
    Find<Button>("CloseButton").Click+=(sender,eventArgs)=>window.Close();window.Closing+=(sender,eventArgs)=>{if(installing)eventArgs.Cancel=true;};
    Find<Grid>("Titlebar").MouseLeftButtonDown+=(sender,eventArgs)=>{if(eventArgs.ButtonState==System.Windows.Input.MouseButtonState.Pressed)window.DragMove();};
    Find<Button>("BrowseButton").Click+=(sender,eventArgs)=>{using(var dialog=new Forms.FolderBrowserDialog()){dialog.Description="Elige dónde instalar Shark";dialog.SelectedPath=destination;if(dialog.ShowDialog()==Forms.DialogResult.OK){try{destination=ValidateDestination(dialog.SelectedPath);Find<TextBlock>("Destination").Text=destination;}catch(Exception error){Find<TextBlock>("ErrorLabel").Text=error.Message;}}}};
    Find<Button>("InstallButton").Click+=async(sender,eventArgs)=>{if(done){Launch();return;}await Install();};
    var preview=Array.IndexOf(args,"--preview");if(preview>=0&&preview+1<args.Length){window.ShowActivated=false;window.Left=-10000;window.WindowStartupLocation=WindowStartupLocation.Manual;window.Loaded+=(sender,eventArgs)=>window.Dispatcher.BeginInvoke(new Action(()=>{if(args.Contains("--preview-progress"))SetInstalling();if(args.Contains("--preview-done")){SetInstalling();SetDone();}Render(args[preview+1]);app.Shutdown(0);}),DispatcherPriority.ApplicationIdle);}
#if TEST_SETUP
    var smoke=Array.IndexOf(args,"--test-install");if(smoke>=0&&smoke+1<args.Length){destination=ValidateDestination(args[smoke+1]);window.ShowActivated=false;window.Left=-10000;window.WindowStartupLocation=WindowStartupLocation.Manual;window.Loaded+=async(sender,eventArgs)=>{await Install();app.Shutdown(done?0:1);};}
#endif
    app.Run(window);return 0;
   }catch(Exception error){MessageBox.Show("No se ha podido iniciar el instalador de Shark.\n\n"+error.Message,"Shark",MessageBoxButton.OK,MessageBoxImage.Error);return 1;}
  }
 }
 static void Render(string path){window.UpdateLayout();var bitmap=new RenderTargetBitmap((int)window.ActualWidth,(int)window.ActualHeight,96,96,PixelFormats.Pbgra32);bitmap.Render(window);var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bitmap));using(var file=File.Create(path))encoder.Save(file);}
 static void SetInstalling(){installing=true;Find<Button>("InstallButton").IsEnabled=false;Find<Button>("CloseButton").IsEnabled=false;Find<StackPanel>("DestinationPanel").Visibility=Visibility.Collapsed;Find<StackPanel>("ProgressPanel").Visibility=Visibility.Visible;Find<TextBlock>("Heading").Text="Preparando tu espacio.";Find<TextBlock>("Description").Text="Shark estará listo en unos instantes. Después podrás elegir idiomas, aspecto y audio.";Find<TextBlock>("ProgressLabel").Text="Preparando archivos…";Find<TextBlock>("ErrorLabel").Text="";}
 static void SetDone(){installing=false;done=true;Find<Button>("CloseButton").IsEnabled=true;Find<Button>("InstallButton").IsEnabled=true;Find<Button>("InstallButton").Content="Abrir Shark  →";Find<TextBlock>("Eyebrow").Text="Todo listo";Find<TextBlock>("Heading").Text="Tu aleta te espera.";Find<TextBlock>("Description").Text="Abre Shark para configurar tu espacio. La aleta te acompañará mientras trabajas.";Find<ProgressBar>("Progress").IsIndeterminate=false;Find<ProgressBar>("Progress").Value=100;Find<TextBlock>("ProgressLabel").Text="Shark se ha instalado correctamente.";Find<TextBlock>("Footer").Text="Bienvenido a Shark.";}
 static async Task Install(){
  if(installing)return;SetInstalling();string temp=null;
  try{
   destination=ValidateDestination(destination);var drive=new DriveInfo(Path.GetPathRoot(destination));if(drive.AvailableFreeSpace<900L*1024*1024)throw new IOException("Se necesitan al menos 900 MB libres para instalar Shark.");
   temp=Path.Combine(Path.GetTempPath(),"Shark-setup-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(temp);var payload=Path.Combine(temp,"Shark-update.exe");
   await Task.Run(()=>{using(var input=Resource("Payload"))using(var output=File.Create(payload)){var buffer=new byte[1024*1024];long copied=0;int count;while((count=input.Read(buffer,0,buffer.Length))>0){output.Write(buffer,0,count);copied+=count;var percent=input.CanSeek?copied*100.0/input.Length:0;window.Dispatcher.Invoke(()=>{Find<ProgressBar>("Progress").Value=percent;Find<TextBlock>("ProgressLabel").Text="Preparando archivos · "+Math.Floor(percent)+" %";});}}using(var input=File.OpenRead(payload))if(Hash(input)!=TextResource("PayloadHash"))throw new IOException("El instalador está incompleto. Descarga Shark de nuevo.");});
   Find<ProgressBar>("Progress").IsIndeterminate=true;Find<TextBlock>("ProgressLabel").Text="Instalando Shark…";
   int code=await Task.Run(()=>{using(var process=Process.Start(new ProcessStartInfo(payload,"/S /currentuser /D="+destination){UseShellExecute=false,CreateNoWindow=true})){process.WaitForExit();return process.ExitCode;}});
   if(code!=0||!File.Exists(Path.Combine(destination,"Shark.exe")))throw new IOException("No se ha podido completar la instalación ("+code+"). Comprueba la carpeta y vuelve a intentarlo.");SetDone();
  }catch(Exception error){installing=false;Find<Button>("InstallButton").IsEnabled=true;Find<Button>("InstallButton").Content="Volver a intentar";Find<Button>("CloseButton").IsEnabled=true;Find<ProgressBar>("Progress").IsIndeterminate=false;Find<TextBlock>("ErrorLabel").Text=error.Message;Find<TextBlock>("ProgressLabel").Text="La instalación no se ha completado.";
  }finally{if(temp!=null)try{Directory.Delete(temp,true);}catch{}}
 }
 static void Launch(){try{Process.Start(new ProcessStartInfo(Path.Combine(destination,"Shark.exe")){UseShellExecute=true});window.Close();}catch(Exception error){Find<TextBlock>("ErrorLabel").Text=error.Message;}}
}
