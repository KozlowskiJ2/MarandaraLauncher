<?php
$instance['Marandara'] = array_merge($instance['Marandara'], array(
    "loader" => array(
        "minecraft_version" => "1.21.1",
        "loader_type" => "neoforge",
        "loader_version" => "21.1.268"
    ),
    "verify" => true,
    "ignored" => array(
        'logs',
        'saves',
        'screenshots',
        'crash-reports',
        'local',
        '.cache',
        'options.txt',
        'optionsof.txt',
        'usernamecache.json',
        'usercache.json',
        'servers.dat',
        'config/axiom',
        'config/sodium-options.json',
        'config/iris.properties'
    ),
    "whitelist" => array(),
    "whitelistActive" => false,
    "jvm_args" => array(),
    "game_args" => array(),
    "status" => array(
        "nameServer" => "Marandara",
        "ip" => "127.0.0.1",
        "port" => 25565
    )
));
?>
